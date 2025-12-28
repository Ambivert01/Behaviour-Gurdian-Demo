export default function FeaturesTable({ features }) {
  const featureData = [
    { key: 'Copy/Paste Count', value: features.copyPasteCount || 0, high: 3 },
    { key: 'Tab Switches', value: features.tabSwitchCount || 0, high: 2 },
    { key: 'UPI Attempts', value: features.upiAttempts || 0, high: 2 },
    { key: 'OTP Pastes', value: features.otpPastes || 0, high: 1 },
    { key: 'Mouse Speed', value: features.mouseSpeedAvg?.toFixed(1) || 0, high: 500 },
    { key: 'Key Rate', value: features.keyPressRate?.toFixed(1) || 0, high: 10 }
  ]

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200">
            <th className="text-left py-3 font-semibold text-gray-900">Feature</th>
            <th className="text-right py-3 font-semibold text-gray-900">Value</th>
            <th className="text-right py-3 font-semibold text-gray-900">Threshold</th>
          </tr>
        </thead>
        <tbody>
          {featureData.map((item, idx) => (
            <tr key={idx} className="border-b border-gray-50 hover:bg-gray-50">
              <td className="py-3 font-medium text-gray-900">{item.key}</td>
              <td className={`text-right py-3 font-semibold ${
                item.value > item.high ? 'text-red-600' : 'text-green-600'
              }`}>
                {item.value}
              </td>
              <td className="text-right py-3 text-sm text-gray-500">{item.high}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
