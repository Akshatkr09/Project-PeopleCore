from fastapi import FastAPI, HTTPException
from .schemas import PayrollRequest, CalculationRequest
from .engine import calculate_one, calculate_period
app = FastAPI(title='PeopleCore Payroll & Workforce Analytics', version='1.0.0')
@app.get('/health')
def health(): return {'status':'ok','service':'peoplecore-payroll'}
@app.post('/v1/payroll/calculate')
def calculate(payload: PayrollRequest):
    try: return {'items':calculate_period(payload)}
    except ValueError as exc: raise HTTPException(status_code=422, detail=str(exc)) from exc
@app.post('/v1/payroll/calculate-one')
def calculate_single(payload: CalculationRequest):
    try: return calculate_one(payload)
    except ValueError as exc: raise HTTPException(status_code=422, detail=str(exc)) from exc
@app.post('/v1/analytics/headcount')
def headcount(payload: dict):
    rows=payload.get('employees',[])
    active=[r for r in rows if r.get('status')=='ACTIVE']
    by_department={}
    for row in active:
        key=row.get('department') or 'Unassigned'; by_department[key]=by_department.get(key,0)+1
    return {'total':len(rows),'active':len(active),'byDepartment':by_department}
@app.post('/v1/analytics/attendance')
def attendance(payload: dict):
    rows=payload.get('records',[]); days=max(0,int(payload.get('scheduledDays',0)))
    present=sum(1 for r in rows if r.get('status') in ('PRESENT','LATE','WORK_FROM_HOME','HALF_DAY'))
    absent=sum(1 for r in rows if r.get('status')=='ABSENT')
    return {'records':len(rows),'presentEquivalent':present,'absent':absent,'attendanceRate':round(present/days*100,2) if days else 0.0}
