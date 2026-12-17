// Seed catalogue of roles, permissions and their mapping (Blueprint B.2, H.6).
// Roles BOARD_MEMBER and IDEA_MANAGER are provisional until OD-08 / OD-09 are decided.

const ROLES = [
  {
    code: 'STUDENT',
    name: 'Student',
    description: 'Registered student; access limited to own batch modules and own projects.',
  },
  {
    code: 'SUPERVISOR',
    name: 'Supervisor',
    description: 'Faculty responsible for allocated projects.',
  },
  {
    code: 'EXAMINER',
    name: 'Examiner',
    description: 'Faculty who evaluates assigned projects (never a project they supervise).',
  },
  {
    code: 'ADMIN',
    name: 'IIT Admin',
    description: 'Administrative access for modules, allocation, evaluation and users.',
  },
  {
    code: 'BOARD_MEMBER',
    name: 'Board Member',
    description: 'Faculty with project-level access to confidential discussion (OD-08).',
  },
  {
    code: 'IDEA_MANAGER',
    name: 'Idea Manager',
    description: 'Authorised user who manages the Project Idea Repository (OD-09).',
  },
];

const PERMISSIONS = [
  {
    code: 'account.approve',
    description: 'Approve or reject faculty and admin accounts and roles',
  },
  {
    code: 'module.manage',
    description: 'Create, publish, edit and close modules, batches and semesters',
  },
  {
    code: 'registration.submit',
    description: 'Register for a module, submit form and preferences',
  },
  { code: 'team.manage', description: 'Invite, accept and decline SPL-2 team invitations' },
  { code: 'allocation.manage', description: 'Run, adjust and finalise supervisor allocations' },
  { code: 'proposal.submit', description: 'Submit and resubmit project proposals' },
  { code: 'proposal.review', description: 'Review proposals and give student-visible feedback' },
  { code: 'progress.submit', description: 'Submit progress updates' },
  { code: 'progress.review', description: 'Review progress, give feedback and record meetings' },
  {
    code: 'discussion.participate',
    description: 'Read and post in confidential faculty discussion (plus project relation)',
  },
  { code: 'grant.manage', description: 'Manage project faculty grants' },
  { code: 'examiner.assign', description: 'Assign examiners to projects' },
  { code: 'schedule.manage', description: 'Schedule presentations' },
  { code: 'evaluation.submit', description: 'Enter and submit evaluations' },
  { code: 'result.publish', description: 'Publish evaluation results' },
  { code: 'submission.submit', description: 'Submit final project materials' },
  { code: 'submission.read', description: 'Read and download final project materials' },
  { code: 'idea.read', description: 'Browse the Project Idea Repository' },
  { code: 'idea.manage', description: 'Manage the Project Idea Repository' },
  { code: 'audit.read', description: 'Read the audit log' },
];

// Role code -> permission codes. Roles grant capability only; project access still
// requires an assignment (Blueprint B.2 access layers).
const ROLE_PERMISSIONS = {
  STUDENT: [
    'registration.submit',
    'team.manage',
    'proposal.submit',
    'progress.submit',
    'submission.submit',
    'idea.read',
  ],
  SUPERVISOR: [
    'proposal.review',
    'progress.review',
    'discussion.participate',
    'submission.read',
    'idea.read',
  ],
  EXAMINER: ['evaluation.submit', 'discussion.participate', 'submission.read', 'idea.read'],
  ADMIN: [
    'account.approve',
    'module.manage',
    'allocation.manage',
    'grant.manage',
    'examiner.assign',
    'schedule.manage',
    'result.publish',
    'submission.read',
    'idea.read',
    'idea.manage',
    'audit.read',
  ],
  BOARD_MEMBER: ['discussion.participate', 'idea.read'],
  IDEA_MANAGER: ['idea.read', 'idea.manage'],
};

module.exports = { ROLES, PERMISSIONS, ROLE_PERMISSIONS };
