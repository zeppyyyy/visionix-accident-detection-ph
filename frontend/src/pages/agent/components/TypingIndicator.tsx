export const TypingIndicator = () => (
  <div className="flex flex-col gap-1 message-enter">
    <span className="text-xs font-semibold text-gray-800">ResCute</span>
    <div className="flex items-center gap-1.5 py-0.5">
      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce bounce-delay-0" />
      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce bounce-delay-1" />
      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce bounce-delay-2" />
    </div>
  </div>
)

export default TypingIndicator
