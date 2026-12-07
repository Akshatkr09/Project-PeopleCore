import { describe,it,expect } from 'vitest';
import request from 'supertest';
import { app } from './app.js';
describe('PeopleCore API foundation',()=>{
 it('exposes a health endpoint',async()=>{const r=await request(app).get('/health');expect(r.status).toBe(200);expect(r.body.status).toBe('ok')});
 it('returns a consistent 404 envelope',async()=>{const r=await request(app).get('/not-a-route');expect(r.status).toBe(404);expect(r.body.error.code).toBe('NOT_FOUND')});
 it('requires authentication for employee collection',async()=>{const r=await request(app).get('/api/v1/employees');expect(r.status).toBe(401)});
 it('requires authentication for performance endpoints',async()=>{const r=await request(app).get('/api/v1/performance');expect(r.status).toBe(401)});
 it('requires authentication for onboarding endpoints',async()=>{const r=await request(app).get('/api/v1/onboarding/demo');expect(r.status).toBe(401)});
 it('requires authentication for payroll endpoints',async()=>{const r=await request(app).get('/api/v1/payroll/periods');expect(r.status).toBe(401)});
 it('rejects invalid login payload',async()=>{const r=await request(app).post('/api/v1/auth/login').send({email:'bad',password:'short'});expect(r.status).toBe(400);expect(r.body.error.code).toBe('VALIDATION_ERROR')});
});
