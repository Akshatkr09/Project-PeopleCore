import { Router } from 'express';
import { z } from 'zod';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../../db.js';
import { allowRoles } from '../../middleware/auth.js';
import type { AuthRequest } from '../../types.js';
import { writeAudit } from '../audit/audit.service.js';
export const employeesRouter = Router();
const employeeInput = z.object({ employeeCode:z.string().trim().min(2).max(30), firstName:z.string().trim().min(1).max(80), lastName:z.string().trim().min(1).max(80), workEmail:z.string().email(), title:z.string().trim().min(2).max(100), hireDate:z.coerce.date(), departmentId:z.string().optional(), managerId:z.string().optional(), employmentType:z.enum(['FULL_TIME','PART_TIME','CONTRACT','INTERN']).default('FULL_TIME') });
const hr = allowRoles(Role.HR_OFFICER, Role.ADMIN);
employeesRouter.get('/', allowRoles(Role.EMPLOYEE,Role.MANAGER,Role.HR_OFFICER,Role.PAYROLL_SPECIALIST,Role.ADMIN), async (req: AuthRequest,res,next)=>{
 try {
  const page=Math.max(1,Number(req.query.page)||1), limit=Math.min(100,Math.max(1,Number(req.query.limit)||20));
  const q=typeof req.query.q==='string'?req.query.q.trim():'';
  const baseWhere: Prisma.EmployeeWhereInput = { status: { not:'OFFBOARDED' }, ...(q?{OR:[{firstName:{contains:q,mode:'insensitive'}},{lastName:{contains:q,mode:'insensitive'}},{employeeCode:{contains:q,mode:'insensitive'}},{workEmail:{contains:q,mode:'insensitive'}}]}:{}) };
  const where: Prisma.EmployeeWhereInput = req.principal!.role==='EMPLOYEE' ? { ...baseWhere, id: req.principal!.employeeId ?? '__no_employee__' } : req.principal!.role==='MANAGER' ? { ...baseWhere, AND: [{ OR: [{ id: req.principal!.employeeId ?? '__no_employee__' }, { managerId: req.principal!.employeeId ?? '__no_employee__' }] }] } : baseWhere;
  const [items,total]=await prisma.$transaction([prisma.employee.findMany({where,skip:(page-1)*limit,take:limit,orderBy:{firstName:'asc'},select:{id:true,employeeCode:true,firstName:true,lastName:true,workEmail:true,title:true,status:true,hireDate:true,department:{select:{id:true,name:true}},manager:{select:{id:true,firstName:true,lastName:true}}}}),prisma.employee.count({where})]);
  res.json({data:items,meta:{page,limit,total,totalPages:Math.ceil(total/limit)}});
 } catch(e){next(e)}
});
employeesRouter.post('/',hr,async(req:AuthRequest,res,next)=>{
 try {
  const input=employeeInput.parse(req.body);
  if(input.managerId===undefined && input.departmentId===undefined) { /* valid unassigned hire */ }
  const employee=await prisma.employee.create({data:{...input,hireDate:input.hireDate},select:{id:true,employeeCode:true,firstName:true,lastName:true,workEmail:true,title:true,status:true,hireDate:true,departmentId:true,managerId:true}});
  await writeAudit({actorUserId:req.principal!.userId,action:'EMPLOYEE_CREATED',entityType:'Employee',entityId:employee.id,requestId:req.requestId});
  res.status(201).json({data:employee});
 }catch(e){next(e)}
});
employeesRouter.get('/:id',allowRoles(Role.EMPLOYEE,Role.MANAGER,Role.HR_OFFICER,Role.PAYROLL_SPECIALIST,Role.ADMIN),async(req:AuthRequest,res,next)=>{
 try {
  const employee=await prisma.employee.findUnique({where:{id:req.params.id},select:{id:true,employeeCode:true,firstName:true,lastName:true,workEmail:true,phone:true,title:true,status:true,hireDate:true,department:{select:{id:true,name:true}},manager:{select:{id:true,firstName:true,lastName:true}},reports:{select:{id:true,firstName:true,lastName:true,title:true}}}});
  if(!employee)return res.status(404).json({error:{code:'NOT_FOUND',message:'Employee not found'}});
  const own=req.principal!.employeeId===employee.id;
  const managerCanView=req.principal!.role==='MANAGER' && (own || (await prisma.employee.count({where:{id:employee.id,managerId:req.principal!.employeeId}}))>0);
  if(req.principal!.role==='EMPLOYEE'&&!own)return res.status(403).json({error:{code:'FORBIDDEN',message:'You can only view your own employee profile'}});
  if(req.principal!.role==='MANAGER'&&!managerCanView)return res.status(403).json({error:{code:'FORBIDDEN',message:'Managers can only view their direct reports'}});
  res.json({data:employee});
 }catch(e){next(e)}
});
employeesRouter.put('/:id/salary',allowRoles(Role.HR_OFFICER,Role.PAYROLL_SPECIALIST,Role.ADMIN),async(req:AuthRequest,res,next)=>{
 try {
  const input=z.object({currency:z.string().length(3).default('INR'),baseSalary:z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),payFrequency:z.enum(['MONTHLY','WEEKLY','BIWEEKLY']).default('MONTHLY'),effectiveFrom:z.coerce.date(),components:z.array(z.object({code:z.string().min(1).max(40),name:z.string().min(1).max(100),kind:z.enum(['EARNING','DEDUCTION']),calculationType:z.enum(['FIXED','PERCENTAGE']),amount:z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),taxable:z.boolean().default(true)})).max(40)}).parse(req.body);
  const result=await prisma.$transaction(async tx=>{const employee=await tx.employee.findUnique({where:{id:req.params.id},select:{id:true}});if(!employee)throw Object.assign(new Error('Employee not found'),{status:404,code:'NOT_FOUND'});const previous=await tx.salaryProfile.findFirst({where:{employeeId:employee.id,effectiveTo:null},orderBy:{effectiveFrom:'desc'}});if(previous&&input.effectiveFrom<=previous.effectiveFrom)throw Object.assign(new Error('A new salary profile must have a later effective date'),{status:409,code:'INVALID_EFFECTIVE_DATE'});if(previous)await tx.salaryProfile.update({where:{id:previous.id},data:{effectiveTo:new Date(input.effectiveFrom.getTime()-1)}});const profile=await tx.salaryProfile.create({data:{employeeId:employee.id,currency:input.currency,baseSalary:new Prisma.Decimal(input.baseSalary),payFrequency:input.payFrequency,effectiveFrom:input.effectiveFrom}});if(input.components.length)await tx.salaryComponent.createMany({data:input.components.map(c=>({...c,salaryProfileId:profile.id,amount:new Prisma.Decimal(c.amount)}))});return profile;},{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  await writeAudit({actorUserId:req.principal!.userId,action:'SALARY_PROFILE_UPDATED',entityType:'SalaryProfile',entityId:result.id,requestId:req.requestId});
  res.json({data:{id:result.id,employeeId:result.employeeId,currency:result.currency,effectiveFrom:result.effectiveFrom}});
 }catch(e){next(e)}
});

employeesRouter.patch('/:id',hr,async(req:AuthRequest,res,next)=>{
 try {
  const patch=employeeInput.partial().extend({status:z.enum(['ACTIVE','ON_LEAVE','NOTICE_PERIOD','OFFBOARDED']).optional(),terminationDate:z.coerce.date().nullable().optional()}).parse(req.body);
  const updated=await prisma.employee.update({where:{id:req.params.id},data:patch});
  await writeAudit({actorUserId:req.principal!.userId,action:'EMPLOYEE_UPDATED',entityType:'Employee',entityId:updated.id,requestId:req.requestId,metadata:{fields:Object.keys(patch)}});
  res.json({data:{id:updated.id,status:updated.status,updatedAt:updated.updatedAt}});
 }catch(e){next(e)}
});
