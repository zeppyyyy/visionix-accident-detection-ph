export interface ApiCamera {
  id:              string
  display_name:    string
  stream_url:      string          // clean URL, never contains credentials
  protocol:        'rtsp' | 'http'
  zone_name:       string
  status:          string
  created_at:      string
  has_credentials?: boolean
  width?:          number | null
  height?:         number | null
  kvs_status?:     string | null
}

export interface ApiZone {
  id:           number
  name:         string
  camera_count: number
}

export interface ProbeRequestPayload {
  protocol?:   'rtsp' | 'http'
  stream_url?: string
  host?:       string
  port?:       number
  username?:   string
  password?:   string
  brand?:      string
  path?:       string
  channel?:    number
}

export interface AddCameraPayload extends ProbeRequestPayload {
  display_name: string
  purok_name:   string
}

export interface ProbeResult {
  ok:                boolean
  stage:             string
  message:           string
  hint:              string
  url_clean:         string | null
  width:             number | null
  height:            number | null
  upgraded_from_sub: boolean
  brand_guess:       string | null
  tried:             string[]
}

export type AddCameraResponse = ApiCamera
