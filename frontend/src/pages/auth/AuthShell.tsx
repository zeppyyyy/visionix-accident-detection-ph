import type { ReactNode } from 'react'

export const AuthShell = ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) => (
  <div className="min-h-[100dvh] bg-[#f5f5f7] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
    <div className="mx-auto w-full max-w-sm">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] bg-[#2B2B2B] shadow-sm">
          <img src="/logo_white.png" alt="" className="h-9 w-9 object-contain" />
        </div>
        <h1 className="text-[28px] font-semibold tracking-tight text-gray-900">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] leading-snug text-gray-500">{subtitle}</p>}
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] ring-1 ring-black/5">
        {children}
      </div>
    </div>
  </div>
)

export const Field = ({
  label, id, type = 'text', value, onChange, autoComplete, hint, inputMode,
}: {
  label: string; id: string; type?: string; value: string; onChange: (v: string) => void
  autoComplete?: string; hint?: string; inputMode?: 'email' | 'text'
}) => (
  <label htmlFor={id} className="block">
    <span className="mb-1.5 block text-[13px] font-medium text-gray-500">{label}</span>
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      inputMode={inputMode}
      autoCapitalize="none"
      spellCheck={false}
      className="h-12 w-full rounded-xl bg-gray-100 px-4 text-base text-gray-900 placeholder:text-gray-400
        transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008080]/50"
    />
    {hint && <span className="mt-1.5 block text-xs text-gray-400">{hint}</span>}
  </label>
)

export const PrimaryButton = ({ children, disabled, type = 'submit' }: {
  children: ReactNode; disabled?: boolean; type?: 'submit' | 'button'
}) => (
  <button
    type={type}
    disabled={disabled}
    className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-[#008080] text-[17px] font-semibold text-white
      transition active:scale-[0.98] hover:bg-teal-700 disabled:opacity-40 motion-reduce:transition-none"
  >
    {children}
  </button>
)

export const ErrorNote = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{children}</p>
)
