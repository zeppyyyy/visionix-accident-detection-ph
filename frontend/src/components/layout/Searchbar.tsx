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
      className={`${className} h-10 rounded-full flex items-center px-4 bg-white border transition-colors ${
        focused ? 'border-black' : 'border-[#E8E8E8]'
      }`}
    >
      <Search
        style={{ fontSize: 18 }}
        className={`mr-2 flex-shrink-0 transition-colors ${focused ? 'text-black' : 'text-gray-400'}`}
      />
      <input
        type="text"
        value={query}
        placeholder={focused ? '' : 'Search for Device'}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="w-full outline-none text-sm text-gray-700 bg-transparent"
      />
    </form>
  )
}

export default Searchbar
