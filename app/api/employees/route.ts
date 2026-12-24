import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";
const sql = () => neon(process.env.DATABASE_URL!);

async function profile() {
  const { data } = await auth.getSession();
  if (!data?.user) return null;
  const db = sql();
  const rows = await db`SELECT id, company_id, role, active FROM user_profiles WHERE id = ${data.user.id} LIMIT 1`;
  return rows.length && rows[0].active ? rows[0] : null;
}

export async function GET() {
  try {
    const p = await profile();
    if (!p) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    const db = sql();
    const [employees, departments, positions] = await Promise.all([
      db`SELECT e.id, e.employee_code, e.full_name, e.cpf, e.pis, e.birth_date, e.email, e.phone,
        e.admission_date, e.termination_date, e.salary, e.contract_type, e.workload_hours,
        e.status, e.cost_center, e.notes, j.name AS position_name, d.name AS department_name
        FROM employees e LEFT JOIN job_positions j ON j.id=e.position_id
        LEFT JOIN departments d ON d.id=e.department_id
        WHERE e.company_id=${p.company_id} ORDER BY e.full_name`,
      db`SELECT id,name FROM departments WHERE company_id=${p.company_id} AND active=true ORDER BY name`,
      db`SELECT id,name,department_id FROM job_positions WHERE company_id=${p.company_id} AND active=true ORDER BY name`
    ]);
    return NextResponse.json({ employees, departments, positions });
  } catch (error) {
    console.error("GET /api/employees", error);
    return NextResponse.json({ error: "Erro ao consultar colaboradores." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const p = await profile();
    if (!p || !["administrador", "rh", "dp"].includes(p.role))
      return NextResponse.json({ error: "Sem permissão para cadastrar colaboradores." }, { status: 403 });

    const body = await request.json();
    const fullName = String(body.full_name || "").trim();
    const salary = Number(body.salary ?? 0);
    if (!fullName) return NextResponse.json({ error: "Informe o nome completo." }, { status: 400 });
    if (!Number.isFinite(salary) || salary < 0) return NextResponse.json({ error: "Informe um salário válido." }, { status: 400 });

    const db = sql();
    let departmentId: string | null = null;
    let positionId: string | null = null;
    const departmentName = String(body.department_name || "").trim();
    const positionName = String(body.position_name || "").trim();

    if (departmentName) {
      const found = await db`SELECT id FROM departments WHERE company_id=${p.company_id} AND lower(name)=lower(${departmentName}) LIMIT 1`;
      if (found.length) departmentId = found[0].id;
      else {
        const made = await db`INSERT INTO departments(company_id,name) VALUES(${p.company_id},${departmentName}) RETURNING id`;
        departmentId = made[0].id;
      }
    }
    if (positionName) {
      const found = await db`SELECT id FROM job_positions WHERE company_id=${p.company_id} AND lower(name)=lower(${positionName}) LIMIT 1`;
      if (found.length) positionId = found[0].id;
      else {
        const made = await db`INSERT INTO job_positions(company_id,department_id,name) VALUES(${p.company_id},${departmentId},${positionName}) RETURNING id`;
        positionId = made[0].id;
      }
    }

    const result = await db`INSERT INTO employees(
      company_id, employee_code, full_name, cpf, pis, birth_date, email, phone,
      position_id, department_id, admission_date, salary, contract_type,
      workload_hours, status, cost_center, notes
    ) VALUES (
      ${p.company_id}, ${body.employee_code || null}, ${fullName}, ${body.cpf || null},
      ${body.pis || null}, ${body.birth_date || null}, ${body.email || null}, ${body.phone || null},
      ${positionId}, ${departmentId}, ${body.admission_date || null}, ${salary},
      ${body.contract_type || "CLT"}, ${body.workload_hours ? Number(body.workload_hours) : null},
      ${body.status || "Ativo"}, ${body.cost_center || null}, ${body.notes || null}
    ) RETURNING id, full_name, salary, status`;

    await db`INSERT INTO audit_logs(company_id,actor_user_id,action,entity,entity_id)
      VALUES(${p.company_id},${p.id},${"create"},${"employee"},${result[0].id})`;
    return NextResponse.json({ employee: result[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/employees", error);
    return NextResponse.json({ error: "Não foi possível salvar o colaborador. Confira CPF, datas e campos obrigatórios." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const p = await profile();
    if (!p || !["administrador", "rh", "dp"].includes(p.role))
      return NextResponse.json({ error: "Sem permissão para alterar colaboradores." }, { status: 403 });
    const body = await request.json();
    const db = sql();
    if (body.status && Object.keys(body).every(k => ["id","status"].includes(k))) {
      const { id, status } = body;
      if (!id || !["Ativo", "Inativo"].includes(status))
        return NextResponse.json({ error: "Informe o colaborador e um status válido." }, { status: 400 });
      const result = await db`UPDATE employees SET status=${status}, updated_at=now()
        WHERE id=${id} AND company_id=${p.company_id} RETURNING id`;
      if (!result.length) return NextResponse.json({ error: "Colaborador não encontrado." }, { status: 404 });
      await db`INSERT INTO audit_logs(company_id,actor_user_id,action,entity,entity_id)
        VALUES(${p.company_id},${p.id},${status === "Ativo" ? "reactivate" : "deactivate"},${"employee"},${id})`;
      return NextResponse.json({ success: true });
    }
    const id=String(body.id||"");
    const fullName=String(body.full_name||"").trim();
    const salary=Number(body.salary??0);
    if(!id||!fullName)return NextResponse.json({error:"Informe o colaborador e o nome completo."},{status:400});
    if(!Number.isFinite(salary)||salary<0)return NextResponse.json({error:"Informe um salário válido."},{status:400});
    const current=await db`SELECT id FROM employees WHERE id=${id} AND company_id=${p.company_id} LIMIT 1`;
    if(!current.length)return NextResponse.json({error:"Colaborador não encontrado."},{status:404});
    let departmentId:string|null=null;let positionId:string|null=null;
    const departmentName=String(body.department_name||"").trim();
    const positionName=String(body.position_name||"").trim();
    if(departmentName){const found=await db`SELECT id FROM departments WHERE company_id=${p.company_id} AND lower(name)=lower(${departmentName}) LIMIT 1`;if(found.length)departmentId=found[0].id;else{const made=await db`INSERT INTO departments(company_id,name) VALUES(${p.company_id},${departmentName}) RETURNING id`;departmentId=made[0].id;}}
    if(positionName){const found=await db`SELECT id FROM job_positions WHERE company_id=${p.company_id} AND lower(name)=lower(${positionName}) LIMIT 1`;if(found.length)positionId=found[0].id;else{const made=await db`INSERT INTO job_positions(company_id,department_id,name) VALUES(${p.company_id},${departmentId},${positionName}) RETURNING id`;positionId=made[0].id;}}
    await db`UPDATE employees SET employee_code=${body.employee_code||null},full_name=${fullName},cpf=${body.cpf||null},pis=${body.pis||null},birth_date=${body.birth_date||null},email=${body.email||null},phone=${body.phone||null},position_id=${positionId},department_id=${departmentId},admission_date=${body.admission_date||null},salary=${salary},contract_type=${body.contract_type||"CLT"},workload_hours=${body.workload_hours?Number(body.workload_hours):null},cost_center=${body.cost_center||null},notes=${body.notes||null},updated_at=now() WHERE id=${id} AND company_id=${p.company_id}`;
    await db`INSERT INTO audit_logs(company_id,actor_user_id,action,entity,entity_id,details)
      VALUES(${p.company_id},${p.id},${"update"},${"employee"},${id},jsonb_build_object('updated_fields',${JSON.stringify(["employee_code","full_name","cpf","pis","birth_date","email","phone","department","position","admission_date","salary","contract_type","workload_hours","cost_center","notes"])}::jsonb))`;
    return NextResponse.json({success:true});
  } catch (error) {
    console.error("PATCH /api/employees", error);
    return NextResponse.json({ error: "Não foi possível atualizar o cadastro. Confira os dados informados." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const p = await profile();
    if (!p || p.role !== "administrador")
      return NextResponse.json({ error: "A exclusão permanente é exclusiva do administrador." }, { status: 403 });
    const { id, confirmName } = await request.json();
    if (!id || !confirmName) return NextResponse.json({ error: "Confirme o nome do colaborador." }, { status: 400 });
    const db = sql();
    const employee = await db`SELECT id, full_name FROM employees WHERE id=${id} AND company_id=${p.company_id} LIMIT 1`;
    if (!employee.length) return NextResponse.json({ error: "Colaborador não encontrado." }, { status: 404 });
    if (employee[0].full_name !== confirmName) return NextResponse.json({ error: "O nome de confirmação não confere." }, { status: 400 });
    const payroll = await db`SELECT count(*)::int AS total FROM payroll_items WHERE employee_id=${id} AND company_id=${p.company_id}`;
    if (Number(payroll[0]?.total || 0) > 0)
      return NextResponse.json({ error: "Este colaborador possui registros de folha. Para preservar o histórico, não é possível excluí-lo permanentemente. Altere o status para Inativo." }, { status: 409 });
    await db`DELETE FROM employees WHERE id=${id} AND company_id=${p.company_id}`;
    await db`INSERT INTO audit_logs(company_id,actor_user_id,action,entity,entity_id)
      VALUES(${p.company_id},${p.id},${"permanent_delete"},${"employee"},${id})`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/employees", error);
    return NextResponse.json({ error: "Não foi possível excluir permanentemente o colaborador." }, { status: 500 });
  }
}
