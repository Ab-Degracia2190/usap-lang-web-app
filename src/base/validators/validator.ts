// Utility function to check if a string is empty or contains only whitespace
function isEmpty(value: string | null | undefined): boolean {
    return value === null || value === undefined || !value.trim();
}

// Generic validator function
function validateField(value: any, errorMessage: string): string | null {
    return isEmpty(value) ? errorMessage : null;
}

// Updated generic validator function for required fields
export function validateRequiredField(value: any, fieldName: string): string | null {
    const errorMessage = `${fieldName} is required.`;
    if (typeof value === 'string' || value instanceof String) {
        return validateField(value, errorMessage);
    }
    return value.length === 0 ? errorMessage : null;
}

// Additional specific validators
export function validateMobile(mobile: string): string | null {
    if (isEmpty(mobile)) {
        return 'Mobile number is required';
    }
    const mobileRegex = /^[0-9]{10,15}$/;
    return !mobileRegex.test(mobile) ? 'Invalid mobile number format' : null;
}

export function validateEmail(email: string | null | undefined, isRequired: boolean): string | null {
    if (isRequired) {
        // Case 1: Email is required
        return validateRequiredField(email, 'Email') ||
            (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '') ? 'Please enter a valid email.' : null);
    } else {
        // Case 2: Email is not required, but must be valid if entered
        return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ? 'Please enter a valid email.'
            : null;
    }
}

export function validatePassword(password: string | null | undefined): string | null {
    return validateRequiredField(password, 'Password') ||
        (!/^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(password || '')
            ? 'Password must contain at least 8 characters with uppercase, number and special character.'
            : null);
}

export function validateLoginPassword(password: string | null | undefined): string | null {
    return validateRequiredField(password, 'Password');
}

export function validateConfirmPassword(password: string | null | undefined, confirmPassword: string | null | undefined): string | null {
    return validateRequiredField(confirmPassword, 'Confirm password') ||
        (password !== confirmPassword ? 'Password doesn\'t match' : null);
}

export function validateForm(
    formData: { [key: string]: any } | { [key: string]: any }[],
    requiredFields: { [key: string]: boolean },
    customErrorMessages: { [key: string]: string } = {} // Optional custom messages
): { [index: number]: { [key: string]: string } } | { [key: string]: string } {

    const isEmpty = (value: any) => {
        return value === undefined || value === null || value === '' ||
            (Array.isArray(value) && value.length === 0);
    };

    const validateSingleObject = (data: { [key: string]: any }) => {
        const errors: { [key: string]: string } = {};

        for (const [key, value] of Object.entries(data)) {
            if (requiredFields[key] && isEmpty(value)) {
                errors[key] = customErrorMessages[key] || `${key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} is required.`;
            }
        }

        return errors;
    };

    if (Array.isArray(formData)) {
        const errors: { [index: number]: { [key: string]: string } } = {};

        formData.forEach((field, index) => {
            const fieldErrors = validateSingleObject(field);
            if (Object.keys(fieldErrors).length > 0) {
                errors[index] = fieldErrors;
            }
        });

        return errors;
    }
    else {
        return validateSingleObject(formData);
    }
}