import { Link } from 'react-router-dom';
import { PrimaryButton } from '../components/Buttons';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-5xl font-bold text-[#2B2B8F] mb-2">404</h1>
        <p className="text-gray-500 mb-6">This page doesn't exist.</p>
        <Link to="/dashboard">
          <PrimaryButton>Back to Dashboard</PrimaryButton>
        </Link>
      </div>
    </div>
  );
}
