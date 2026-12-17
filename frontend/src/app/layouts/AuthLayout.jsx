import { Outlet } from 'react-router-dom';

// Centered card used by Login, Register, password reset and Pending Approval (Blueprint C.1).
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-full flex-col items-center bg-slate-50 px-4 py-10">
      <div className="mb-6 text-center">
        <p className="text-2xl font-bold text-navy-800">SPL Hub</p>
        <p className="text-sm text-slate-600">Software Project Lab, IIT, University of Dhaka</p>
      </div>
      <div className="w-full max-w-md rounded-md border border-slate-300 bg-white p-6 shadow-sm">
        {children ?? <Outlet />}
      </div>
    </div>
  );
}
