import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

const sql = () => neon(process.env.DATABASE_URL!);

async function profile() {
  const { data } = await auth.getSession();
  if (!data?.user) return null;

  const db = sql();
  const rows = await db`SELECT id, company_id, role, active
    FROM user_profiles
    WHERE id = ${data.user.id}
    LIMIT 1`;

  if (!rows.length || !rows[0].active) return null;
  return rows[0];
}

export async function GET() {
  try {
    const p = await profile();
    if (!p) {
      return NextResponse.json(
        { error: "Acesso não autorizado. Solicite liberação ao administrador." },
        { status: 403 }
      );
    }

    const db = sql();
    const employees = await db`SELECT
      e.id, e.full_name, e.cpf, e.admission_date, e.salary, e.status,
      j.name AS position_name, d.name AS department_name
      FROM employees e
      LEFT JOIN job_positions j ON j.id = e.position_id
      LEFT JOIN departments d ON d.id = e.department_id
      WHERE e.company_id = ${p.company_id}
      ORDER BY e.full_name`;

    return NextResponse.json({ employees });
  } catch (error) {
    console.error("GET /api/employees:", error);
    return NextResponse.json(
      { error: "Erro ao consultar colaboradores. Verifique a conexão com o banco de dados." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const p = await profile();
    if (!p || !["administrador", "rh", "dp"].includes(p.role)) {
      return NextResponse.json(
        { error: "Sem permissão para cadastrar colaboradores." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const name = String(body.full_name || "").trim();
    const salary = Number(body.salary ?? 0);

    if (!name) {
      return NextResponse.json({ error: "Informe o nome completo." }, { status: 400 });
    }
    if (!Number.isFinite(salary) || salary < 0) {
      return NextResponse.json({ error: "Informe um salário válido." }, { status: 400 });
    }

    const db = sql();
    const result = await db`INSERT INTO employees(company_id, full_name, salary)
      VALUES(${p.company_id}, ${name}, ${salary})
      RETURNING id, full_name, salary, status`;

    await db`INSERT INTO audit_logs(company_id, actor_user_id, action, entity, entity_id)
      VALUES(${p.company_id}, ${p.id}, "create", "employee", ${result[0].id})`;

    return NextResponse.json({ employee: result[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/employees:", error);
    return NextResponse.json(
      { error: "Não foi possível salvar o colaborador. Verifique os dados e tente novamente." },
      { status: 500 }
    );
  }
}
