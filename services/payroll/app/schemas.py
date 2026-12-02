from datetime import date
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict

class SalaryComponent(BaseModel):
    model_config = ConfigDict(extra='forbid')
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=100)
    kind: Literal['EARNING', 'DEDUCTION']
    calculationType: Literal['FIXED', 'PERCENTAGE']
    amount: Decimal = Field(ge=0, max_digits=14, decimal_places=2)

class EmployeeInput(BaseModel):
    model_config = ConfigDict(extra='forbid')
    employeeId: str = Field(min_length=1, max_length=100)
    baseSalary: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    currency: str = Field(default='INR', min_length=3, max_length=3)
    components: list[SalaryComponent] = Field(default_factory=list)
    unpaidLeaveDays: Decimal = Field(default=Decimal('0'), ge=0)
    overtimeHours: Decimal = Field(default=Decimal('0'), ge=0, le=744)

class PayrollRules(BaseModel):
    model_config = ConfigDict(extra='forbid')
    standardWorkingDays: Decimal = Field(default=Decimal('26'), gt=0, le=31)
    overtimeMultiplier: Decimal = Field(default=Decimal('1.5'), ge=1, le=5)
    unpaidLeaveDivisor: Decimal = Field(default=Decimal('26'), gt=0, le=31)
    rounding: Literal['HALF_UP', 'HALF_EVEN'] = 'HALF_UP'

class PeriodInput(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: str = Field(min_length=1)
    startDate: date
    endDate: date
    rules: PayrollRules

class PayrollRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    period: PeriodInput
    employees: list[EmployeeInput]

class AttendanceAdjustment(BaseModel):
    model_config = ConfigDict(extra='forbid')
    unpaidLeaveDays: Decimal = Field(default=Decimal('0'), ge=0)
    overtimeHours: Decimal = Field(default=Decimal('0'), ge=0, le=744)

class CalculationRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    employee: EmployeeInput
    rules: PayrollRules
    adjustment: AttendanceAdjustment = Field(default_factory=AttendanceAdjustment)

class CalculationResponse(BaseModel):
    employeeId: str
    currency: str
    grossPay: str
    totalDeductions: str
    netPay: str
    breakdown: dict
    calculationHash: str
