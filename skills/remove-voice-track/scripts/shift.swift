import AVFoundation
// usage: shift in.wav out.wav cents
let a = CommandLine.arguments
let inF = try AVAudioFile(forReading: URL(fileURLWithPath: a[1]))
let fmt = inF.processingFormat
let eng = AVAudioEngine(), pl = AVAudioPlayerNode(), tp = AVAudioUnitTimePitch()
tp.pitch = Float(a[3])!; tp.rate = 1.0; tp.overlap = 32
eng.attach(pl); eng.attach(tp)
eng.connect(pl, to: tp, format: fmt); eng.connect(tp, to: eng.mainMixerNode, format: fmt)
let maxF: AVAudioFrameCount = 4096
try eng.enableManualRenderingMode(.offline, format: fmt, maximumFrameCount: maxF)
try eng.start(); pl.scheduleFile(inF, at: nil, completionHandler: nil); pl.play()
var s = fmt.settings; s[AVFormatIDKey] = kAudioFormatLinearPCM; s[AVLinearPCMBitDepthKey] = 32; s[AVLinearPCMIsFloatKey] = true; s[AVLinearPCMIsNonInterleaved] = false
let outF = try AVAudioFile(forWriting: URL(fileURLWithPath: a[2]), settings: s)
let buf = AVAudioPCMBuffer(pcmFormat: eng.manualRenderingFormat, frameCapacity: maxF)!
let total = inF.length + 44100
while eng.manualRenderingSampleTime < total {
  let n = min(AVAudioFrameCount(total - eng.manualRenderingSampleTime), maxF)
  let st = try eng.renderOffline(n, to: buf)
  if st == .success { try outF.write(from: buf) } else { print("status", st.rawValue); break }
}
outF.close(); print("rendered", eng.manualRenderingSampleTime)
