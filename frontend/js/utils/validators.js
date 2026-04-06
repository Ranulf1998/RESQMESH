// Validation Utilities
const Validators = {
    // Check if value is empty
    isEmpty(value) {
        if (value === null || value === undefined) return true;
        if (typeof value === 'string') return value.trim() === '';
        if (Array.isArray(value)) return value.length === 0;
        if (typeof value === 'object') return Object.keys(value).length === 0;
        return false;
    },

    // Validate email
    isEmail(email) {
        const regex = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
        return regex.test(email);
    },

    // Validate phone number (Philippine format)
    isPhone(phone) {
        const cleaned = phone.replace(/\D/g, '');
        const regex = /^(09|\+639)\d{9}$/;
        return regex.test(cleaned) || /^\d{10}$/.test(cleaned);
    },

    // Validate URL
    isUrl(url) {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    },

    // Validate number
    isNumber(value) {
        return !isNaN(parseFloat(value)) && isFinite(value);
    },

    // Validate integer
    isInteger(value) {
        return Number.isInteger(Number(value));
    },

    // Validate within range
    isInRange(value, min, max) {
        const num = Number(value);
        return num >= min && num <= max;
    },

    // Validate length
    isValidLength(value, min, max) {
        const length = String(value).length;
        return length >= min && length <= max;
    },

    // Validate password strength
    validatePassword(password) {
        const errors = [];
        
        if (password.length < 8) {
            errors.push('Password must be at least 8 characters');
        }
        if (!/[A-Z]/.test(password)) {
            errors.push('Password must contain at least one uppercase letter');
        }
        if (!/[a-z]/.test(password)) {
            errors.push('Password must contain at least one lowercase letter');
        }
        if (!/[0-9]/.test(password)) {
            errors.push('Password must contain at least one number');
        }
        if (!/[!@#$%^&*]/.test(password)) {
            errors.push('Password must contain at least one special character (!@#$%^&*)');
        }
        
        return {
            valid: errors.length === 0,
            errors: errors,
            strength: this.getPasswordStrength(password)
        };
    },

    getPasswordStrength(password) {
        let strength = 0;
        if (password.length >= 8) strength++;
        if (password.length >= 12) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[a-z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[!@#$%^&*]/.test(password)) strength++;
        
        if (strength <= 2) return 'weak';
        if (strength <= 4) return 'medium';
        return 'strong';
    },

    // Validate emergency data
    validateEmergency(data) {
        const errors = {};
        
        if (this.isEmpty(data.type)) {
            errors.type = 'Emergency type is required';
        }
        
        if (this.isEmpty(data.location)) {
            errors.location = 'Location is required';
        }
        
        if (data.priority && !Constants.EMERGENCY_PRIORITY[data.priority.toUpperCase()]) {
            errors.priority = 'Invalid priority level';
        }
        
        return {
            valid: Object.keys(errors).length === 0,
            errors
        };
    },

    // Validate team member data
    validateTeamMember(data) {
        const errors = {};
        
        if (this.isEmpty(data.name)) {
            errors.name = 'Name is required';
        }
        
        if (this.isEmpty(data.role)) {
            errors.role = 'Role is required';
        }
        
        if (data.email && !this.isEmail(data.email)) {
            errors.email = 'Invalid email format';
        }
        
        if (data.phone && !this.isPhone(data.phone)) {
            errors.phone = 'Invalid phone number format';
        }
        
        return {
            valid: Object.keys(errors).length === 0,
            errors
        };
    },

    // Validate node data
    validateNode(data) {
        const errors = {};
        
        if (this.isEmpty(data.name)) {
            errors.name = 'Node name is required';
        }
        
        if (this.isEmpty(data.type)) {
            errors.type = 'Node type is required';
        }
        
        if (data.battery !== undefined && !this.isInRange(data.battery, 0, 100)) {
            errors.battery = 'Battery level must be between 0 and 100';
        }
        
        return {
            valid: Object.keys(errors).length === 0,
            errors
        };
    },

    // Validate coordinates
    validateCoordinates(lat, lng) {
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    },

    // Validate file
    validateFile(file, allowedTypes, maxSize) {
        const errors = [];
        
        if (!allowedTypes.includes(file.type)) {
            errors.push(`File type ${file.type} is not allowed`);
        }
        
        if (file.size > maxSize) {
            errors.push(`File size exceeds ${this.formatBytes(maxSize)}`);
        }
        
        return {
            valid: errors.length === 0,
            errors
        };
    },

    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    // Sanitize input
    sanitize(str) {
        if (!str) return '';
        return str
            .trim()
            .replace(/[<>]/g, '')
            .replace(/[&]/g, '&amp;')
            .replace(/["']/g, '');
    },

    // Validate date range
    isDateRangeValid(startDate, endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        return start <= end;
    },

    // Validate future date
    isFutureDate(date) {
        return new Date(date) > new Date();
    },

    // Validate past date
    isPastDate(date) {
        return new Date(date) < new Date();
    },

    // Validate UUID
    isUUID(uuid) {
        const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return regex.test(uuid);
    }
};

// Make available globally
window.Validators = Validators;