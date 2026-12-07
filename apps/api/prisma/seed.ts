import { config as loadDotEnv } from 'dotenv';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
loadDotEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') });
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, Prisma } from '@prisma/client';
const prisma = new PrismaClient();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD?.trim() || 'ChangeMe123!';
if (DEMO_PASSWORD.length < 10) throw new Error('DEMO_PASSWORD must be at least 10 characters (login validation requires 10+).');

async function main() {
  const departmentRows = [
    { name: 'Engineering', code: 'ENG' },
    { name: 'People & Culture', code: 'HR' },
    { name: 'Finance', code: 'FIN' },
    { name: 'Operations', code: 'OPS' },
  ];
  const departments = new Map<string, string>();
  for (const item of departmentRows) {
    const row = await prisma.department.upsert({ where: { code: item.code }, update: { name: item.name }, create: item });
    departments.set(item.code, row.id);
  }

  const leaveTypes = [
    { code: 'ANNUAL', name: 'Annual Leave', annualAllowance: new Prisma.Decimal('18.00'), isPaid: true },
    { code: 'SICK', name: 'Sick Leave', annualAllowance: new Prisma.Decimal('12.00'), isPaid: true },
    { code: 'CASUAL', name: 'Casual Leave', annualAllowance: new Prisma.Decimal('6.00'), isPaid: true },
    { code: 'UNPAID', name: 'Unpaid Leave', annualAllowance: new Prisma.Decimal('0.00'), isPaid: false },
  ];
  const leaveTypeIds = new Map<string, string>();
  for (const item of leaveTypes) {
    const row = await prisma.leaveType.upsert({ where: { code: item.code }, update: item, create: item });
    leaveTypeIds.set(item.code, row.id);
  }

  const shift = await prisma.shift.upsert({
    where: { id: 'peoplecore-general-day-shift' },
    update: {},
    create: { id: 'peoplecore-general-day-shift', name: 'General Day Shift', timezone: 'Asia/Kolkata', startMinute: 600, endMinute: 1080, graceMinutes: 10, breakMinutes: 60 },
  });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const accountSeeds = [
    { email: 'admin@peoplecore.local', role: Role.ADMIN, employeeCode: 'PC-0001', firstName: 'Aarav', lastName: 'Shah', title: 'System Administrator', department: 'HR', salary: '85000.00' },
    { email: 'manager@peoplecore.local', role: Role.MANAGER, employeeCode: 'PC-0002', firstName: 'Maya', lastName: 'Sharma', title: 'Engineering Manager', department: 'ENG', salary: '125000.00' },
    { email: 'employee@peoplecore.local', role: Role.EMPLOYEE, employeeCode: 'PC-0003', firstName: 'Arjun', lastName: 'Mehta', title: 'Software Engineer', department: 'ENG', salary: '72000.00' },
    { email: 'hr@peoplecore.local', role: Role.HR_OFFICER, employeeCode: 'PC-0004', firstName: 'Riya', lastName: 'Kapoor', title: 'HR Officer', department: 'HR', salary: '68000.00' },
    { email: 'payroll@peoplecore.local', role: Role.PAYROLL_SPECIALIST, employeeCode: 'PC-0005', firstName: 'Kabir', lastName: 'Rao', title: 'Payroll Specialist', department: 'FIN', salary: '76000.00' },
  ];
  const employeeIds = new Map<string, string>();
  for (const [index, item] of accountSeeds.entries()) {
    const user = await prisma.user.upsert({ where: { email: item.email }, update: { role: item.role, isActive: true, passwordHash }, create: { email: item.email, passwordHash, role: item.role } });
    const manager = item.role === Role.EMPLOYEE ? employeeIds.get('manager@peoplecore.local') : undefined;
    const employee = await prisma.employee.upsert({
      where: { employeeCode: item.employeeCode },
      update: { firstName: item.firstName, lastName: item.lastName, workEmail: item.email, title: item.title, departmentId: departments.get(item.department), userId: user.id, ...(manager ? { managerId: manager } : {}) },
      create: { employeeCode: item.employeeCode, firstName: item.firstName, lastName: item.lastName, workEmail: item.email, title: item.title, hireDate: new Date('2024-01-15'), departmentId: departments.get(item.department), userId: user.id, managerId: manager },
    });
    employeeIds.set(item.email, employee.id);

    const salaryDate = new Date('2025-01-01');
    let salary = await prisma.salaryProfile.findFirst({ where: { employeeId: employee.id, effectiveFrom: salaryDate } });
    if (!salary) salary = await prisma.salaryProfile.create({ data: { employeeId: employee.id, currency: 'INR', baseSalary: new Prisma.Decimal(item.salary), effectiveFrom: salaryDate } });
    else salary = await prisma.salaryProfile.update({ where: { id: salary.id }, data: { baseSalary: new Prisma.Decimal(item.salary) } });
    const componentSeeds = [
      { code: 'HRA', name: 'House Rent Allowance', kind: 'EARNING', calculationType: 'PERCENTAGE', amount: '40.00', taxable: true },
      { code: 'PF', name: 'Provident Fund', kind: 'DEDUCTION', calculationType: 'FIXED', amount: '1800.00', taxable: false },
    ];
    for (const component of componentSeeds) await prisma.salaryComponent.upsert({ where: { salaryProfileId_code: { salaryProfileId: salary.id, code: component.code } }, update: {}, create: { salaryProfileId: salary.id, ...component } });

    const year = new Date().getFullYear();
    for (const type of leaveTypes) {
      const leaveTypeId = leaveTypeIds.get(type.code)!;
      await prisma.leaveBalance.upsert({
        where: { employeeId_leaveTypeId_year: { employeeId: employee.id, leaveTypeId, year } },
        update: {},
        create: { employeeId: employee.id, leaveTypeId, year, opening: type.annualAllowance, accrued: 0, used: 0 },
      });
    }

    const now = new Date();
    const workDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const clockIn = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 4 + (index % 3), 15));
    await prisma.attendanceRecord.upsert({
      where: { employeeId_workDate: { employeeId: employee.id, workDate } },
      update: {},
      create: { employeeId: employee.id, shiftId: shift.id, workDate, clockIn, timezone: 'Asia/Kolkata', status: index === 2 ? 'LATE' : index === 3 ? 'WORK_FROM_HOME' : 'PRESENT', workedMinutes: 465, source: 'SEED' },
    });
  }

  // A sixth synthetic employee with no login demonstrates directory and manager relationships.
  const contractor = await prisma.employee.upsert({
    where: { employeeCode: 'PC-0006' }, update: {},
    create: { employeeCode: 'PC-0006', firstName: 'Neha', lastName: 'Verma', workEmail: 'neha.verma@example.test', title: 'Operations Associate', hireDate: new Date('2025-05-05'), departmentId: departments.get('OPS'), managerId: employeeIds.get('manager@peoplecore.local') },
  });
  const contractorSalaryDate = new Date('2025-05-05');
  const sampleSalary = await prisma.salaryProfile.findFirst({ where: { employeeId: contractor.id, effectiveFrom: contractorSalaryDate } }) ?? await prisma.salaryProfile.create({ data: { employeeId: contractor.id, currency: 'INR', baseSalary: '54000.00', effectiveFrom: contractorSalaryDate } });
  await prisma.salaryComponent.upsert({ where: { salaryProfileId_code: { salaryProfileId: sampleSalary.id, code: 'PF' } }, update: {}, create: { salaryProfileId: sampleSalary.id, code: 'PF', name: 'Provident Fund', kind: 'DEDUCTION', calculationType: 'FIXED', amount: '1800.00', taxable: false } });
  const year = new Date().getFullYear();
  for (const type of leaveTypes) {
    const leaveTypeId = leaveTypeIds.get(type.code)!;
    await prisma.leaveBalance.upsert({ where: { employeeId_leaveTypeId_year: { employeeId: contractor.id, leaveTypeId, year } }, update: {}, create: { employeeId: contractor.id, leaveTypeId, year, opening: type.annualAllowance, accrued: 0, used: 0 } });
  }

  const employeeId = employeeIds.get('employee@peoplecore.local')!;
  const annualLeaveTypeId = leaveTypeIds.get('ANNUAL')!;
  const pendingKey = `peoplecore-seed-leave-${year}`;
  await prisma.leaveRequest.upsert({
    where: { idempotencyKey: pendingKey }, update: {},
    create: { employeeId, leaveTypeId: annualLeaveTypeId, startDate: new Date(Date.UTC(year, 11, 10)), endDate: new Date(Date.UTC(year, 11, 11)), requestedDays: new Prisma.Decimal('2.00'), reason: 'Family commitment (synthetic demo request)', status: 'PENDING', idempotencyKey: pendingKey },
  });

  const managerId = employeeIds.get('manager@peoplecore.local')!;
  await prisma.performanceReview.upsert({
    where: { id: 'peoplecore-seed-review' }, update: {},
    create: { id: 'peoplecore-seed-review', employeeId, reviewerId: managerId, periodStart: new Date(Date.UTC(year, 0, 1)), periodEnd: new Date(Date.UTC(year, 11, 31)), rating: new Prisma.Decimal('4.25'), strengths: 'Consistent delivery and thoughtful collaboration.', improvements: 'Continue strengthening technical design documentation.', goals: [{ title: 'Own a service improvement', status: 'IN_PROGRESS' }] },
  });

  const onboardingEmployee = employeeIds.get('employee@peoplecore.local')!;
  await prisma.onboardingRecord.upsert({
    where: { employeeId: onboardingEmployee }, update: {},
    create: { employeeId: onboardingEmployee, status: 'COMPLETED', tasks: [{ label: 'Account provisioning', completed: true }, { label: 'Policy acknowledgement', completed: true }, { label: 'Team introduction', completed: true }], startedAt: new Date('2024-01-15'), completedAt: new Date('2024-01-19') },
  });

  console.log(`Seeded synthetic PeopleCore workspace. All demo accounts use the demo password from DEMO_PASSWORD (default: ChangeMe123!).`);
  console.log('Accounts: admin@peoplecore.local, manager@peoplecore.local, employee@peoplecore.local, hr@peoplecore.local, payroll@peoplecore.local');
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
