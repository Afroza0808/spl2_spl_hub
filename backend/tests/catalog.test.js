const { ROLES, PERMISSIONS, ROLE_PERMISSIONS } = require('../src/db/catalog/rolesPermissions');

describe('roles and permissions catalogue', () => {
  const roleCodes = ROLES.map((r) => r.code);
  const permissionCodes = PERMISSIONS.map((p) => p.code);

  it('contains the roles defined in the blueprint', () => {
    expect(roleCodes).toEqual(
      expect.arrayContaining([
        'STUDENT',
        'SUPERVISOR',
        'EXAMINER',
        'ADMIN',
        'BOARD_MEMBER',
        'IDEA_MANAGER',
      ]),
    );
  });

  it('has unique codes', () => {
    expect(new Set(roleCodes).size).toBe(roleCodes.length);
    expect(new Set(permissionCodes).size).toBe(permissionCodes.length);
  });

  it('only maps existing roles to existing permissions', () => {
    for (const [role, codes] of Object.entries(ROLE_PERMISSIONS)) {
      expect(roleCodes).toContain(role);
      for (const code of codes) expect(permissionCodes).toContain(code);
    }
  });

  it('never gives students approval, allocation or evaluation powers', () => {
    const student = ROLE_PERMISSIONS.STUDENT;
    for (const forbidden of [
      'account.approve',
      'allocation.manage',
      'evaluation.submit',
      'result.publish',
      'discussion.participate',
    ]) {
      expect(student).not.toContain(forbidden);
    }
  });
});
