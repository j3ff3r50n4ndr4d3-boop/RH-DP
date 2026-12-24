import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";
const sql = () => neon(process.env.DATABASE_URL!);

async function getAdmin() {
  const { data } = await auth.getSession();
  if (!data?.user) return null;
  const db = sql();
  const rows = await db`SELECT id, company_id, role, active FROM user_profiles WHERE id=${data.user.id} LIMIT 1`;
  if (!rows.length || !rows[0].active || rows[0].role !== "administrador") return null;
  return rows[0];
}

const tables = ["departments","job_positions","benefits","employees","employee_documents","employee_history","employee_benefits","payroll_periods","payroll_items","time_entries","leave_requests","hr_settings","audit_logs"];
const columns: Record<string,string[]> = {
 departments:["id","company_id","name","cost_center","active","created_at"],
 job_positions:["id","company_id","department_id","name","active","created_at"],
 benefits:["id","company_id","name","description","active","created_at"],
 employees:["id","company_id","employee_code","full_name","cpf","pis","birth_date","email","phone","position_id","department_id","admission_date","termination_date","salary","contract_type","workload_hours","status","cost_center","notes","created_at","updated_at"],
 employee_documents:["id","company_id","employee_id","document_type","storage_key","title","issue_date","expiry_date","status","notes","uploaded_by","file_name","mime_type","file_size","file_data","created_at","updated_at"],
 employee_history:["id","company_id","employee_id","event_type","event_date","title","description","created_by","created_at"],
 employee_benefits:["id","company_id","employee_id","benefit_id","monthly_amount","start_date","end_date","status","created_at"],
 payroll_periods:["id","company_id","reference_month","status","created_at"],
 payroll_items:["id","company_id","payroll_period_id","employee_id","base_salary","earnings","deductions","fgts","inss","irrf","net_pay","notes","created_at"],
 time_entries:["id","company_id","employee_id","entry_date","event_type","hours","notes","created_by","created_at"],
 leave_requests:["id","company_id","employee_id","leave_type","start_date","end_date","status","notes","approved_by","created_at"],
 hr_settings:["company_id","fgts_rate","thirteenth_rate","vacation_rate","employer_charges_rate","updated_at"],
 audit_logs:["id","company_id","actor_user_id","action","entity","entity_id","details","created_at"]
};

export async function GET() {
 try {
  const p=await getAdmin(); if(!p) return NextResponse.json({error:"Acesso restrito ao administrador."},{status:403});
  const db=sql(); const data:Record<string,unknown[]>={};
  const queries:Record<string,Promise<any[]>>={
 departments:db`SELECT * FROM departments WHERE company_id=${p.company_id}`,
 job_positions:db`SELECT * FROM job_positions WHERE company_id=${p.company_id}`,
 benefits:db`SELECT * FROM benefits WHERE company_id=${p.company_id}`,
 employees:db`SELECT * FROM employees WHERE company_id=${p.company_id}`,
 employee_documents:db`SELECT * FROM employee_documents WHERE company_id=${p.company_id}`,
 employee_history:db`SELECT * FROM employee_history WHERE company_id=${p.company_id}`,
 employee_benefits:db`SELECT * FROM employee_benefits WHERE company_id=${p.company_id}`,
 payroll_periods:db`SELECT * FROM payroll_periods WHERE company_id=${p.company_id}`,
 payroll_items:db`SELECT * FROM payroll_items WHERE company_id=${p.company_id}`,
 time_entries:db`SELECT * FROM time_entries WHERE company_id=${p.company_id}`,
 leave_requests:db`SELECT * FROM leave_requests WHERE company_id=${p.company_id}`,
 hr_settings:db`SELECT * FROM hr_settings WHERE company_id=${p.company_id}`,
 audit_logs:db`SELECT * FROM audit_logs WHERE company_id=${p.company_id} ORDER BY id`
};
for(const table of tables) data[table]=await queries[table];
  return new NextResponse(JSON.stringify({format:"RH-PRO-BACKUP",version:1,createdAt:new Date().toISOString(),companyId:p.company_id,data},null,2),{headers:{"Content-Type":"application/json","Content-Disposition":'attachment; filename="rh-pro-backup.json"',"Cache-Control":"no-store"}});
 } catch(e){console.error("backup",e);return NextResponse.json({error:"Falha ao gerar backup."},{status:500})}
}

export async function POST(request:Request) {
 try {
  const p=await getAdmin(); if(!p) return NextResponse.json({error:"Acesso restrito ao administrador."},{status:403});
  const payload=await request.json();
  if(payload?.format!=="RH-PRO-BACKUP" || !payload.data || typeof payload.data!=="object") return NextResponse.json({error:"Arquivo de backup inválido."},{status:400});
  const db=sql(); let restored=0;
  for(const table of ["departments","job_positions","benefits","employees","employee_documents","employee_benefits","payroll_periods","payroll_items","time_entries","leave_requests","hr_settings","audit_logs"]){
   const rows=payload.data[table]; if(!Array.isArray(rows)) continue;
   for(const row of rows){
    if(!row || typeof row!=="object") continue;
    const allowed=columns[table]; const keys=allowed.filter(k=>k!=="company_id" && Object.prototype.hasOwnProperty.call(row,k));
    const cols=["company_id",...keys]; const vals=[p.company_id,...keys.map(k=>row[k])];
    const placeholders=vals.map((_,i)=>"$"+(i+1)).join(",");
    const updates=keys.filter(k=>k!=="id").map(k=>k+"=EXCLUDED."+k);
    const conflictKey=table==="hr_settings"?"company_id":(keys.includes("id")?"id":null);
    const conflict=conflictKey ? "ON CONFLICT ("+conflictKey+") DO "+(updates.length?"UPDATE SET "+updates.join(","):"NOTHING") : "";
    const query="INSERT INTO public."+table+" ("+cols.join(",")+") VALUES ("+placeholders+") "+conflict;
    await db.query(query,vals); restored++;
   }
  }
  return NextResponse.json({success:true,restored});
 } catch(e){console.error("restore",e);return NextResponse.json({error:"Não foi possível restaurar o backup. Verifique se ele pertence ao RH PRO e tente novamente."},{status:500})}
}

export async function DELETE() {
 try {
  const p=await getAdmin(); if(!p) return NextResponse.json({error:"Acesso restrito ao administrador."},{status:403});
  const db=sql();
  await db`DELETE FROM audit_logs WHERE company_id=${p.company_id}`;
  await db`DELETE FROM payroll_items WHERE company_id=${p.company_id}`;
  await db`DELETE FROM leave_requests WHERE company_id=${p.company_id}`;
  await db`DELETE FROM time_entries WHERE company_id=${p.company_id}`;
  await db`DELETE FROM employee_documents WHERE company_id=${p.company_id}`;
  await db`DELETE FROM employee_history WHERE company_id=${p.company_id}`;
  await db`DELETE FROM employee_benefits WHERE company_id=${p.company_id}`;
  await db`DELETE FROM employees WHERE company_id=${p.company_id}`;
  await db`DELETE FROM payroll_periods WHERE company_id=${p.company_id}`;
  await db`DELETE FROM job_positions WHERE company_id=${p.company_id}`;
  await db`DELETE FROM departments WHERE company_id=${p.company_id}`;
  await db`DELETE FROM benefits WHERE company_id=${p.company_id}`;
  return NextResponse.json({success:true});
 } catch(e){console.error("reset",e);return NextResponse.json({error:"Não foi possível reiniciar os dados da empresa."},{status:500})}
}
