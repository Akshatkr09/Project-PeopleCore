import { Router } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../../db.js';
import { allowRoles } from '../../middleware/auth.js';
export const auditRouter=Router();
auditRouter.get('/',allowRoles(Role.HR_OFFICER,Role.ADMIN),async(req,res,next)=>{try{const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||50));const [data,total]=await prisma.$transaction([prisma.auditLog.findMany({skip:(page-1)*limit,take:limit,orderBy:{createdAt:'desc'}}),prisma.auditLog.count()]);res.json({data,meta:{page,limit,total}});}catch(e){next(e)}});
