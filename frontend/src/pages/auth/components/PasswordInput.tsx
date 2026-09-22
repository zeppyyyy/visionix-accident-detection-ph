import { useState } from 'react'
import { TextField, IconButton, InputAdornment } from '@mui/material'
import { Lock, Visibility, VisibilityOff } from '@mui/icons-material'

interface PasswordInputProps {
  value: string
  error?: string
  onChange: (value: string) => void
  disabled?: boolean
}

export const PasswordInput = ({ value, error, onChange, disabled }: PasswordInputProps) => {
  const [showPassword, setShowPassword] = useState(false)

  const handleClickShowPassword = () => {
    setShowPassword(!showPassword)
  }

  const handleMouseDownPassword = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
  }

  return (
    <div className="w-full">
      <TextField
        fullWidth
        type={showPassword ? 'text' : 'password'}
        label="Password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={!!error}
        helperText={error}
        disabled={disabled}
        placeholder="Enter your password"
        slotProps={{
          input: {
            startAdornment: (
              <Lock className="mr-3 text-primary" fontSize="small" />
            ),
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label="toggle password visibility"
                  onClick={handleClickShowPassword}
                  onMouseDown={handleMouseDownPassword}
                  edge="end"
                  size="small"
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        variant="outlined"
        className="w-full"
        sx={{
          '& .MuiOutlinedInput-root': {
            '& fieldset': {
              borderColor: '#e0e0e0',
            },
            '&:hover fieldset': {
              borderColor: '#1976d2',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#1976d2',
            },
          },
          '& .MuiInputBase-input::placeholder': {
            opacity: 0.7,
          },
        }}
      />
    </div>
  )
}
