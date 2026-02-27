import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] px-4">
      <div className="text-center">
        <h1 className="text-9xl font-bold text-[#e8002d] mb-4" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
          404
        </h1>
        <h2 className="text-3xl font-bold text-white mb-4" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
          PAGE NOT FOUND
        </h2>
        <p className="text-gray-400 mb-8">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="inline-block px-6 py-3 bg-[#e8002d] hover:bg-[#c00028] text-white font-bold rounded-lg transition-colors"
          style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
        >
          GO HOME
        </Link>
      </div>
    </div>
  );
}
