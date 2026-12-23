Pod::Spec.new do |s|
  s.name           = 'PhotoIndex'
  s.version        = '1.0.0'
  s.summary        = 'Reads place and date from the photo library'
  s.author         = 'Afterglobe'
  s.homepage       = 'https://example.com'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.frameworks     = 'Photos', 'AVFoundation'
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
