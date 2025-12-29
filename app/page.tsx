'use client'

import { useState, useRef } from 'react'

export default function Home() {
  const [step, setStep] = useState<'upload' | 'generate'>('upload')
  const [isRecording, setIsRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [voiceId, setVoiceId] = useState<string | null>(null)
  const [textToSpeak, setTextToSpeak] = useState('')
  const [generatedAudio, setGeneratedAudio] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedAudios, setGeneratedAudios] = useState<Array<{id: string, text: string, url: string}>>([])

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        setAudioBlob(audioBlob)
        stream.getTracks().forEach(track => track.stop())
      }

      mediaRecorder.start()
      setIsRecording(true)
    } catch (error) {
      console.error('Error accessing microphone:', error)
      alert('Error accessing microphone. Please check permissions.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }

  const cloneVoice = async () => {
    if (!audioBlob) return

    setIsProcessing(true)
    try {
      const formData = new FormData()
      formData.append('audio', audioBlob, 'voice-sample.webm')

      const response = await fetch('/api/clone-voice', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Failed to clone voice')
      }

      const data = await response.json()
      setVoiceId(data.voiceId)
      setStep('generate')
    } catch (error) {
      console.error('Error cloning voice:', error)
      alert('Error cloning voice. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const generateAudio = async () => {
    if (!textToSpeak || !voiceId) return

    setIsGenerating(true)
    try {
      const response = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: textToSpeak,
          voiceId,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate audio')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)

      const newAudio = {
        id: Date.now().toString(),
        text: textToSpeak,
        url,
      }

      setGeneratedAudios([newAudio, ...generatedAudios])
      setGeneratedAudio(url)
      setTextToSpeak('')
    } catch (error) {
      console.error('Error generating audio:', error)
      alert('Error generating audio. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadAudio = (url: string, filename: string) => {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const resetCloning = () => {
    setStep('upload')
    setAudioBlob(null)
    setVoiceId(null)
    setGeneratedAudios([])
    setGeneratedAudio(null)
    setTextToSpeak('')
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-5xl font-bold text-white mb-2 text-center">
          🎙️ Voice Cloner
        </h1>
        <p className="text-gray-300 text-center mb-8">
          Clone your voice and generate unlimited audio files
        </p>

        {step === 'upload' && (
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl">
            <h2 className="text-2xl font-semibold text-white mb-6">
              Step 1: Record Your Voice
            </h2>
            <p className="text-gray-300 mb-6">
              Record at least 30 seconds of clear audio to create your voice clone
            </p>

            <div className="space-y-4">
              {!audioBlob ? (
                <div className="flex flex-col items-center gap-4">
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`px-8 py-4 rounded-full font-semibold text-lg transition-all transform hover:scale-105 ${
                      isRecording
                        ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                        : 'bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white'
                    }`}
                  >
                    {isRecording ? '⏹️ Stop Recording' : '🎤 Start Recording'}
                  </button>
                  {isRecording && (
                    <p className="text-white text-sm">Recording in progress...</p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-white/5 rounded-lg p-4">
                    <p className="text-white mb-2">Preview your recording:</p>
                    <audio
                      controls
                      src={URL.createObjectURL(audioBlob)}
                      className="w-full"
                    />
                  </div>
                  <div className="flex gap-4">
                    <button
                      onClick={() => setAudioBlob(null)}
                      className="flex-1 px-6 py-3 bg-gray-500 hover:bg-gray-600 text-white rounded-lg font-semibold transition-all"
                    >
                      Re-record
                    </button>
                    <button
                      onClick={cloneVoice}
                      disabled={isProcessing}
                      className="flex-1 px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isProcessing ? 'Processing...' : 'Clone Voice ✨'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 'generate' && (
          <div className="space-y-6">
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold text-white">
                  Step 2: Generate Audio
                </h2>
                <button
                  onClick={resetCloning}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm transition-all"
                >
                  Clone New Voice
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-white mb-2 font-medium">
                    Enter text to speak:
                  </label>
                  <textarea
                    value={textToSpeak}
                    onChange={(e) => setTextToSpeak(e.target.value)}
                    placeholder="Type anything you want to hear in your voice..."
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 min-h-[120px]"
                  />
                </div>

                <button
                  onClick={generateAudio}
                  disabled={!textToSpeak || isGenerating}
                  className="w-full px-6 py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02]"
                >
                  {isGenerating ? 'Generating...' : '🎵 Generate Audio'}
                </button>
              </div>
            </div>

            {generatedAudios.length > 0 && (
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl">
                <h3 className="text-xl font-semibold text-white mb-4">
                  Generated Audio Files ({generatedAudios.length})
                </h3>
                <div className="space-y-4">
                  {generatedAudios.map((audio, index) => (
                    <div key={audio.id} className="bg-white/5 rounded-lg p-4">
                      <p className="text-gray-300 text-sm mb-2">
                        "{audio.text.substring(0, 100)}{audio.text.length > 100 ? '...' : ''}"
                      </p>
                      <div className="flex items-center gap-4">
                        <audio
                          controls
                          src={audio.url}
                          className="flex-1"
                        />
                        <button
                          onClick={() => downloadAudio(audio.url, `voice-clone-${index + 1}.mp3`)}
                          className="px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white rounded-lg font-semibold transition-all whitespace-nowrap"
                        >
                          💾 Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 text-center text-gray-400 text-sm">
          <p>Note: This demo uses browser-based voice synthesis for privacy.</p>
          <p>For production-grade voice cloning, connect to ElevenLabs API.</p>
        </div>
      </div>
    </main>
  )
}
