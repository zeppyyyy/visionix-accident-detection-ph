export interface ApiCamera {
  id:           string
  display_name: string
  stream_url:   string
  protocol:     'rtsp' | 'http'
  zone_id:      number
  zone_name:    string
  status:       string
  created_at:   string
}

export interface ApiZone {
  id:           number
  name:         string
  camera_count: number
}

export interface AddCameraPayload {
  display_name: string
  purok_name:   string
  stream_url:   string
}

export interface AddCameraResponse extends ApiCamera {}
