import { TextField } from '@mui/material'
import { Mail } from '@mui/icons-material'

interface EmailInputProps {
  value: string
  error?: string
  onChange: (value: string) => void
  disabled?: boolean
}

export const EmailInput = ({ value, error, onChange, disabled }: EmailInputProps) => {
  return (
    <div className="w-full">
      <TextField
        fullWidth
        type="email"
        label="Email Address"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={!!error}
        helperText={error}
        disabled={disabled}
        placeholder="you@example.com"
        slotProps={{
          input: {
            startAdornment: (
              <Mail className="mr-3 text-primary" fontSize="small" />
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
