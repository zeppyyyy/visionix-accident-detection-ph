import { useState } from 'react'
import { Search } from '@mui/icons-material'

interface SearchbarProps {
  className?: string
}

export const Searchbar = ({ className = 'w-64' }: SearchbarProps) => {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className={`${className} h-11 md:h-10 rounded-xl md:rounded-full flex items-center px-4 transition-colors border ${
        focused ? 'bg-white border-[#008080]/50 ring-2 ring-[#008080]/20 md:border-black md:ring-0' : 'bg-gray-100 border-transparent md:bg-white md:border-[#E8E8E8]'
      }`}
    >
      <Search
        style={{ fontSize: 18 }}
        className={`mr-2 flex-shrink-0 transition-colors ${focused ? 'text-black' : 'text-gray-400'}`}
      />
      <input
        type="text"
        value={query}
        placeholder={focused ? '' : 'Search'}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="w-full outline-none text-sm text-gray-700 bg-transparent"
      />
    </form>
  )
}

export default Searchbar
