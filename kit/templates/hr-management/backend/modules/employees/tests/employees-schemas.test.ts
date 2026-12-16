import { describe, expect, it } from 'vitest';
import { convertToEmployeeSchema, employeeBodySchema } from "../employees.schema";

function firstError(schema: { safeParse: (d: unknown) => { success: boolean; error?: { issues: Array<{ message: string }> } } }, data: unknown) {
  const res = schema.safeParse(data);
  return res.success ? null : res.error?.issues[0]?.message ?? null;
}

describe('schemas/employees', () => {
  const validEmployee = {
    fullName: 'Phạm Lan',
    departmentId: 1,
    title: 'HR Specialist',
    startDate: '2026-01-15',
    contractType: 'indefinite' as const,
  };

  it('R2 requires leftDate when status is left and validates convertToEmployeeSchema', () => {
    expect(employeeBodySchema.parse(validEmployee).status).toBe('active');
    expect(firstError(employeeBodySchema, { ...validEmployee, status: 'left' })).toBe('Vui lòng nhập ngày nghỉ việc.');
    expect(employeeBodySchema.parse({ ...validEmployee, status: 'left', leftDate: '2026-06-30' }).status).toBe('left');
    expect(firstError(employeeBodySchema, { ...validEmployee, baseSalary: -1 })).toBe('Lương cơ bản không được âm.');

    expect(
      convertToEmployeeSchema.parse({
        departmentId: 1,
        title: 'Dev',
        startDate: '2026-05-01',
      }),
    ).toMatchObject({ contractType: 'probation', status: 'probation', copyCv: true });
  });
});
