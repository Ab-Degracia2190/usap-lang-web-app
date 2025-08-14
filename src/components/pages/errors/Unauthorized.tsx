import { Home } from 'lucide-react';
import { Link } from "react-router-dom";

const Error401 = () => {
    return (
        <div className="h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-4">
            <div className="w-full text-center">
                {/* Glitch effect numbers */}
                <div className="relative">
                    <h1 className="text-xl sm:text-5xl md:text-7xl lg:text-8xl font-bold text-gray-900 animate-pulse">401</h1>
                    <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center">
                        <span className="text-xl sm:text-5xl md:text-8xl lg:text-9xl font-bold text-blue-500 opacity-30 animate-bounce" style={{ animationDelay: '0.2s' }}>
                            401
                        </span>
                    </div>
                </div>

                {/* Error message */}
                <div className="space-y-2 md:space-y-4">
                    <h2 className="text-lg sm:text-2xl lg:text-3xl font-semibold text-gray-800">
                        Unauthorized Access
                    </h2>
                    <p className="text-gray-600 text-xs md:text-sm lg:text-lg">
                        Your access is restricted to access the page you're looking for.
                    </p>
                </div>

                {/* Animated SVG illustration */}
                <div className="w-64 h-64 mx-auto">
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                        <circle cx="50" cy="50" r="30" className="fill-none stroke-gray-300 stroke-2 animate-spin" />
                        <circle cx="50" cy="50" r="20" className="fill-none stroke-blue-500 stroke-2 animate-spin" style={{ animationDirection: 'reverse' }} />
                        <circle cx="50" cy="50" r="10" className="fill-blue-500 animate-pulse" />
                    </svg>
                </div>

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Link to="/" className="inline-flex justify-center items-center text-xs px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200 shadow-lg hover:shadow-xl">
                        <Home className="w-5 h-5 mr-2" />
                        Go Home
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default Error401;