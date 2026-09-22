import { LocationOnOutlined } from '@mui/icons-material'

export const LocationCard = () => (
  <div className="flex-1 bg-white rounded-xl px-4 py-3 flex items-center gap-2 border border-gray-100 shadow-sm min-w-0">
    <LocationOnOutlined style={{ fontSize: 19 }} className="text-[#548AD9] shrink-0" />
    <span className="text-gray-600 text-sm truncate">San Pedro, Hagonoy, Bulacan, Philippines</span>
  </div>
)

export default LocationCard
