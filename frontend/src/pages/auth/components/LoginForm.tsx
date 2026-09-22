import { Button, CircularProgress, Divider } from '@mui/material'
import { Google, Apple } from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'
import { EmailInput } from './EmailInput'
import { PasswordInput } from './PasswordInput'
import { useLoginValidation } from '../hooks/useLoginValidation'

export const LoginForm = () => {
  const navigate = useNavigate()
  const { formData, errors, isSubmitting, handleInputChange, handleSubmit, resetForm } =
    useLoginValidation()

  const onSubmit = async () => {
    const success = await handleSubmit()
    if (success) {
      // Store auth token (example)
      localStorage.setItem('authToken', 'token_' + Date.now())
      console.log('Login successful:', formData)
      resetForm()
      // Redirect to dashboard
      navigate('/dashboard')
    }
  }

  return (
    <form className="space-y-6 w-full">
      {/* Email Input */}
      <div>
        <EmailInput
          value={formData.email}
          error={errors.email}
          onChange={(value) => handleInputChange('email', value)}
          disabled={isSubmitting}
        />
      </div>

      {/* Password Input */}
      <div>
        <PasswordInput
          value={formData.password}
          error={errors.password}
          onChange={(value) => handleInputChange('password', value)}
          disabled={isSubmitting}
        />
      </div>

      {/* Forgot Password Link */}
      <div className="flex justify-end">
        <a
          href="#"
          className="text-sm text-primary hover:text-blue-700 font-medium transition-colors"
        >
          Forgot password?
        </a>
      </div>

      {/* Submit Button */}
      <Button
        fullWidth
        variant="contained"
        color="primary"
        size="large"
        onClick={onSubmit}
        disabled={isSubmitting}
        className="py-3 font-semibold text-base"
        sx={{
          textTransform: 'none',
          borderRadius: '8px',
          backgroundColor: '#1976d2',
          '&:hover': {
            backgroundColor: '#1565c0',
          },
          '&:disabled': {
            backgroundColor: '#bdbdbd',
          },
        }}
      >
        {isSubmitting ? (
          <div className="flex items-center gap-2">
            <CircularProgress size={20} color="inherit" />
            <span>Signing in...</span>
          </div>
        ) : (
          'Sign In'
        )}
      </Button>

      {/* Divider */}
      <div className="flex items-center gap-4">
        <Divider className="flex-1" />
        <span className="text-gray-400 text-sm">Or continue with</span>
        <Divider className="flex-1" />
      </div>

      {/* Social Login Buttons */}
      <div className="grid grid-cols-2 gap-4">
        <Button
          fullWidth
          variant="outlined"
          size="large"
          startIcon={<Google />}
          disabled={isSubmitting}
          sx={{
            textTransform: 'none',
            borderRadius: '8px',
            borderColor: '#e0e0e0',
            color: '#333',
            '&:hover': {
              borderColor: '#1976d2',
              backgroundColor: '#f5f5f5',
            },
          }}
        >
          Google
        </Button>
        <Button
          fullWidth
          variant="outlined"
          size="large"
          startIcon={<Apple />}
          disabled={isSubmitting}
          sx={{
            textTransform: 'none',
            borderRadius: '8px',
            borderColor: '#e0e0e0',
            color: '#333',
            '&:hover': {
              borderColor: '#1976d2',
              backgroundColor: '#f5f5f5',
            },
          }}
        >
          Apple
        </Button>
      </div>

      {/* Sign Up Link */}
      <div className="text-center pt-4 border-t border-gray-200">
        <p className="text-gray-600 text-sm">
          Don&apos;t have an account?{' '}
          <a href="#" className="text-primary font-semibold hover:text-blue-700 transition-colors">
            Sign up
          </a>
        </p>
      </div>
    </form>
  )
}
