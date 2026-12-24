Pod::Spec.new do |s|
  s.name           = 'VoiceCall'
  s.version        = '1.0.0'
  s.summary        = 'Appel vocal natif livreur et client de yaammoo'
  s.description    = "CallKit (ecran d'appel du systeme), PushKit (sonnerie app fermee) et Agora (voix)."
  s.author         = 'yaammoo'
  s.homepage       = 'https://yaammoo.com'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'
  # Voix seule, sans les extensions (video, traitement d'image...) : app plus legere.
  # Meme version que `modules/voice-call/android/build.gradle`.
  s.dependency 'AgoraAudio_iOS/RtcBasic', '4.6.4'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,swift}'
  s.resource_bundles = { 'VoiceCallResources' => ['Sounds/*.wav', 'Images/*.png'] }
end
