from datetime import date
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.engine import calculate_one
from app.schemas import CalculationRequest
client=TestClient(app)

def sample():
 return {'employee':{'employeeId':'EMP-1','baseSalary':'52000.00','currency':'INR','components':[{'code':'HRA','name':'House Rent Allowance','kind':'EARNING','calculationType':'PERCENTAGE','amount':'40.00'},{'code':'PF','name':'Provident Fund','kind':'DEDUCTION','calculationType':'FIXED','amount':'1800.00'}]},'rules':{'standardWorkingDays':'26','overtimeMultiplier':'1.5','unpaidLeaveDivisor':'26','rounding':'HALF_UP'},'adjustment':{'unpaidLeaveDays':'1','overtimeHours':'4'}}
def test_payroll_uses_decimal_and_expected_totals():
 r=client.post('/v1/payroll/calculate-one',json=sample()); assert r.status_code==200
 data=r.json(); assert data['grossPay']=='74300.00'; assert data['totalDeductions']=='3800.00'; assert data['netPay']=='70500.00'
def test_calculation_hash_is_deterministic():
 p=sample(); a=client.post('/v1/payroll/calculate-one',json=p).json(); b=client.post('/v1/payroll/calculate-one',json=p).json(); assert a['calculationHash']==b['calculationHash']
def test_negative_net_is_rejected():
 p=sample(); p['employee']['baseSalary']='100.00'; p['employee']['components']=[{'code':'DED','name':'Large deduction','kind':'DEDUCTION','calculationType':'FIXED','amount':'1000.00'}]
 r=client.post('/v1/payroll/calculate-one',json=p); assert r.status_code==422
def test_duplicate_employees_rejected():
 employee={'employeeId':'EMP-1','baseSalary':'1000','currency':'INR','components':[]}
 p={'period':{'id':'P1','startDate':'2026-01-01','endDate':'2026-01-31','rules':{}},'employees':[employee,employee]}
 r=client.post('/v1/payroll/calculate',json=p); assert r.status_code==422
def test_period_date_validation():
 p={'period':{'id':'P1','startDate':'2026-02-01','endDate':'2026-01-01','rules':{}},'employees':[]}
 r=client.post('/v1/payroll/calculate',json=p); assert r.status_code==422
def test_overtime_and_unpaid_leave_are_itemized():
 data=client.post('/v1/payroll/calculate-one',json=sample()).json()
 assert data['breakdown']['overtime']['amount']=='1500.00'
 assert data['breakdown']['unpaidLeave']['amount']=='2000.00'
def test_health(): assert client.get('/health').json()['status']=='ok'
def test_extra_fields_rejected():
 p=sample(); p['employee']['bankAccount']='123'
 assert client.post('/v1/payroll/calculate-one',json=p).status_code==422
