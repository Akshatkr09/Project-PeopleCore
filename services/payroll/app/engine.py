"""Deterministic money calculations. All amounts use Decimal; no binary floats."""
from decimal import Decimal, ROUND_HALF_UP, ROUND_HALF_EVEN
from hashlib import sha256
import json
from .schemas import PayrollRequest, CalculationRequest

CENT = Decimal('0.01')
def money(value: Decimal, mode: str = 'HALF_UP') -> Decimal:
    rounding = ROUND_HALF_UP if mode == 'HALF_UP' else ROUND_HALF_EVEN
    return value.quantize(CENT, rounding=rounding)

def calculate_one(request: CalculationRequest) -> dict:
    emp, rules, adjustment = request.employee, request.rules, request.adjustment
    base = money(emp.baseSalary, rules.rounding)
    per_day = base / rules.unpaidLeaveDivisor
    unpaid_deduction = money(per_day * adjustment.unpaidLeaveDays, rules.rounding)
    hourly_rate = base / (rules.standardWorkingDays * Decimal('8'))
    overtime_pay = money(hourly_rate * adjustment.overtimeHours * rules.overtimeMultiplier, rules.rounding)
    earnings: list[dict] = []
    deductions: list[dict] = []
    for component in emp.components:
        amount = component.amount if component.calculationType == 'FIXED' else base * component.amount / Decimal('100')
        amount = money(amount, rules.rounding)
        row = {'code': component.code, 'name': component.name, 'amount': amount}
        (earnings if component.kind == 'EARNING' else deductions).append(row)
    other_earnings = sum((r['amount'] for r in earnings), Decimal('0'))
    other_deductions = sum((r['amount'] for r in deductions), Decimal('0'))
    gross = money(base + other_earnings + overtime_pay, rules.rounding)
    total_deductions = money(other_deductions + unpaid_deduction, rules.rounding)
    net = money(gross - total_deductions, rules.rounding)
    if net < 0:
        raise ValueError(f'Payroll for employee {emp.employeeId} would produce a negative net pay')
    breakdown = {
        'baseSalary': str(base), 'earnings': [{'code':r['code'],'name':r['name'],'amount':str(r['amount'])} for r in earnings],
        'overtime': {'hours':str(adjustment.overtimeHours),'amount':str(overtime_pay)},
        'deductions': [{'code':r['code'],'name':r['name'],'amount':str(r['amount'])} for r in deductions],
        'unpaidLeave': {'days':str(adjustment.unpaidLeaveDays),'amount':str(unpaid_deduction)},
        'grossPay':str(gross),'totalDeductions':str(total_deductions),'netPay':str(net)
    }
    canonical = json.dumps({'employeeId':emp.employeeId,'currency':emp.currency,'breakdown':breakdown,'rules':rules.model_dump(mode='json')},sort_keys=True,separators=(',',':'))
    return {'employeeId':emp.employeeId,'currency':emp.currency,'grossPay':str(gross),'totalDeductions':str(total_deductions),'netPay':str(net),'breakdown':breakdown,'calculationHash':sha256(canonical.encode()).hexdigest()}

def calculate_period(payload: PayrollRequest) -> list[dict]:
    if payload.period.endDate < payload.period.startDate:
        raise ValueError('Payroll period end date must not precede start date')
    ids = [e.employeeId for e in payload.employees]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate employee IDs are not allowed in one payroll calculation')
    return [calculate_one(CalculationRequest(employee=e, rules=payload.period.rules, adjustment={'unpaidLeaveDays': e.unpaidLeaveDays, 'overtimeHours': e.overtimeHours})) for e in payload.employees]
