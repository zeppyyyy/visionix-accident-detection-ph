import CallMadeIcon from '@mui/icons-material/CallMade'

export const LinkArrow = ({ light = false }: { light?: boolean }) => (
  <button
    type="button"
    title="Open"
    className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-colors
      ${light
        ? 'border-white/60 text-white hover:bg-white hover:text-black'
        : 'border-gray-600 text-gray-600 hover:bg-[#2B2B2B] hover:text-white'}`}
  >
    <CallMadeIcon style={{ fontSize: 13 }} />
  </button>
)
