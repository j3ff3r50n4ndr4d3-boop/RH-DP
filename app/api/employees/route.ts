import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
export const dynamic="force-dynamic";
const sql=()=>neon(process.env.DATABASE_URL!);
async function profile(){
 const {data}=await auth.getSession();if(!data?.user)return null;
 const db=sql();let p=await db`SELECT id,company_id,role,active FROM user_profiles WHERE id=${data.user.id} LIMIT 1`;
 if(p.length)return p[0].active?p[0]:null;
 const count=await db`SELECT count(*)::int AS n FROM user_profiles`;
 if(Number(count[0].n)===0){
  const c=await db`SELECT id FROM companies ORDER BY created_at LIMIT 1`;
  if(!c.length)return null;
  const inserted=await db`INSERT INTO user_profiles(id,company_id,full_name,email,role) VALUES(${data.user.id},${c[0].id},${data.user.name||""},${data.user.email},"administrador") RETURNING id,company_id,role,active`;
  return inserted[0];
 }
 return null;
}
export async function GET(){
 try{const p=await profile();if(!p)return NextResponse.json({error:"Acesso não autorizado. Solicite liberação ao administrador."},{status:403});
 const db=sql();const employees=await db`SELECT e.id,e.full_name,e.cpf,e.admission_date,e.salary,e.status,j.name AS position_name,d.name AS department_name FROM employees e LEFT JOIN job_positions j ON j.id=e.position_id LEFT JOIN departments d ON d.id=e.department_id WHERE e.company_id=${p.company_id} ORDER BY e.full_name`;
 return NextResponse.json({employees});
 }catch(e){console.error(e);return NextResponse.json({error:"Erro ao consultar colaboradores."},{status:500})}
}
export async function POST(req:Request){
 try{const p=await profile();if(!p||!["administrador","rh","dp"].includes(p.role))return NextResponse.json({error:"Sem permissão para cadastrar colaboradores."},{status:403});
 const body=await req.json();const name=String(body.full_name||"").trim();const salary=Math.max(0,Number(body.salary||0));
 if(!name)return NextResponse.json({error:"Informe o nome completo."},{status:400});
 const db=sql();const result=await db`INSERT INTO employees(company_id,full_name,salary) VALUES(${p.company_id},${name},${salary}) RETURNING id,full_name,salary,status`;
 await db`INSERT INTO audit_logs(company_id,actor_user_id,action,entity,entity_id) VALUES(${p.company_id},${p.id},"create","employee",${result[0].id})`;
 return NextResponse.json({employee:result[0]},{status:201});
 }catch(e){console.error(e);return NextResponse.json({error:"Não foi possível salvar o colaborador."},{status:500})}
}