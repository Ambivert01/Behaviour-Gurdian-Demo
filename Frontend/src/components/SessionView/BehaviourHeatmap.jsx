export default function BehaviourHeatmap({ session }) {
  return (
    <div className="grid grid-cols-2 gap-4 text-center">
      <div className="bg-linear-to-br from-blue-50 to-blue-100 p-6 rounded-lg">
        <div className="w-16 h-16 bg-blue-500 rounded-full mx-auto mb-3 shadow-lg"></div>
        <p className="font-semibold text-gray-900">Mouse Activity</p>
        <p className="text-2xl font-bold text-blue-600">{session.features?.mouseSpeedAvg?.toFixed(0) || 0}px/s</p>
      </div>
      <div className="bg-linear-to-br from-green-50 to-green-100 p-6 rounded-lg">
        <div className="w-16 h-16 bg-green-500 rounded-full mx-auto mb-3 shadow-lg"></div>
        <p className="font-semibold text-gray-900">Typing Speed</p>
        <p className="text-2xl font-bold text-green-600">{session.features?.keyPressRate?.toFixed(1) || 0}/s</p>
      </div>
    </div>
  )
}
