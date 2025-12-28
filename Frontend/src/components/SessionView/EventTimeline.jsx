export default function EventTimeline({ events }) {
  const eventTypes = {
    'mousemove': 'mouse',
    'keydown': 'keyboard',
    'copy': 'copy',
    'paste': 'paste',
    'visibilitychange': 'tab',
    'click': 'click'
  }

  const colors = {
    mouse: 'bg-blue-500',
    keyboard: 'bg-green-500',
    copy: 'bg-orange-500',
    paste: 'bg-red-500',
    tab: 'bg-purple-500',
    click: 'bg-indigo-500'
  }

  return (
    <div className="space-y-2 max-h-96 overflow-y-auto">
      {events.slice(-20).map((event, idx) => (
        <div key={idx} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100">
          <div className={`w-3 h-3 rounded-full ${colors[eventTypes[event.type]] || 'bg-gray-400'}`}></div>
          <div className="flex-1 min-w-0">
            <span className="font-medium text-sm text-gray-900 capitalize">{event.type}</span>
            <span className="text-xs text-gray-500 ml-2">• {new Date(event.t).toLocaleTimeString()}</span>
          </div>
          <div className="text-xs bg-gray-100 px-2 py-1 rounded">{event.data?.key || event.data?.x || '...'}</div>
        </div>
      ))}
    </div>
  )
}
