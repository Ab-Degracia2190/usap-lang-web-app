import React from 'react';

interface PrimaryButtonProps {
    label: string;
    className?: string;
    onClick?: () => void;
    type?: "button" | "submit" | "reset" | "button";
    disabled?: boolean;
}

const PrimaryButton: React.FC<PrimaryButtonProps> = ({
    label,
    className = "",
    onClick,
    type = "button",
    disabled = false
}) => {
    return (
        <button
            onClick={onClick}
            type={type}
            disabled={disabled}
            className={`text-white text-[10px] md:text-xs font-semibold rounded cursor-pointer px-4 py-2 w-full transition-colors ${
                disabled 
                    ? 'bg-gray-300 cursor-not-allowed' 
                    : ''
            } ${className}`}
        >
            {label}
        </button>
    );
};

export default PrimaryButton;