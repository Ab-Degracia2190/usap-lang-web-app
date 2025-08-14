import React from 'react';

interface TextInputProps {
    label?: string;
    placeholder?: string;
    className?: string;
    required?: boolean;
    value?: string;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    error?: string;
}

const TextInput: React.FC<TextInputProps> = ({
    label,
    placeholder,
    className = "",
    required = false,
    value = "",
    onChange,
    error
}) => {
    return (
        <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1">
                {label && (
                    <label className="text-[8px] md:text-[10px] text-gray-700">
                        {label}
                    </label>
                )}
                {required && (
                    <span className="text-[8px] md:text[10px] text-red-400">*</span>
                )}
            </div>
            <input 
                type="text" 
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                className={`py-2 px-3 text-[8px] md:text-[10px] border rounded-md transition-colors ${
                    error 
                        ? 'border-red-500 focus:border-red-600 focus:ring-red-200' 
                        : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                } focus:outline-none focus:ring-2 ${className}`} 
                required={required}
                aria-invalid={!!error}
                aria-describedby={error ? `${label}-error` : undefined}
            />
            {error && (
                <span 
                    id={`${label}-error`}
                    className="text-red-500 text-[8px]"
                    role="alert"
                >
                    {error}
                </span>
            )}
        </div>
    );
};

export default TextInput;