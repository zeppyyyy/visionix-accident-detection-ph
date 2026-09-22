from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class PerfPoint(BaseModel):
    label: str
    value: Optional[float] = None   # None = no reviewed events that period


class PerformanceData(BaseModel):
    truePositives:       int
    falsePositives:      int
    pending:             int
    totalDetections:     int
    precision:           Optional[float] = None  # TP/(TP+FP) %
    f1Score:             Optional[float] = None  # 2·P·R/(P+R) — harmonic mean using estimated recall
    recallEst:           Optional[float] = None  # TP/(TP+FP+pending) % — confirmed fraction of all detections; proxy for recall
    falseAlarmRate:      Optional[float] = None  # FP/(TP+FP) % — False Discovery Rate; true FPR needs TN
    avgResponseMin:      Optional[float] = None  # minutes detection→review
    prevPrecision:       Optional[float] = None
    prevF1Score:         Optional[float] = None
    prevRecallEst:       Optional[float] = None
    prevFalseAlarmRate:  Optional[float] = None
    precisionTrend:      list[PerfPoint] = []
    responseTimeTrend:   list[PerfPoint] = []


class ResponderResponse(BaseModel):
    id: str
    name: str
    role: str
    status: str
    model_config = {"from_attributes": True}


class AlertResponse(BaseModel):
    id: str
    severity: str
    camera: str
    message: str
    minsAgo: float


class PendingResponse(BaseModel):
    id: str
    camera: str
    type: str
    minsAgo: float


class DashboardMetrics(BaseModel):
    activeAccidents:     int
    resolvedCases:       int
    cameraOnline:        int
    cameraOffline:       int
    detectionAccuracy:   str
    avgResponseMin:      float
    avgResponseDelta:    float
    responseTrend:       list[float]
    incidentsByDay:      list[int]
    lastIncidentDaysAgo: int
    resolvedByDay:       list[int]
    avgResolutionHrs:    float
    detectionEvents:     int
    falsePositiveRate:   float
    accuracyTrend:       list[float]


class MonitoringAlert(BaseModel):
    id:         str
    camera:     str
    type:       str
    severity:   str
    detectedAt: str


class IncidentRecord(BaseModel):
    id:          str
    title:       str
    severity:    str
    camera:      str
    zone:        str
    date:        str
    responseMin: float
    status:      str
    plates:      list[str]
    clip:        Optional[str]


class CameraPerf(BaseModel):
    name:      str
    zone:      str
    status:    str
    uptime:    float
    incidents: int
    lastEvent: str


class DayPoint(BaseModel):
    label: str
    value: int


class ReportsData(BaseModel):
    incidents:    list[IncidentRecord]
    cameras:      list[CameraPerf]
    trend:        list[DayPoint]
    prevTrend:    list[DayPoint]
    severity:     dict
    prevSeverity: dict
    zones:        list[dict]
    responseDist: list[dict]


class MapCamera(BaseModel):
    id:        str
    name:      str
    zone:      str
    status:    str
    lat:       Optional[float]
    lng:       Optional[float]
    streamUrl: str
    protocol:  str


class MapIncident(BaseModel):
    id:          str
    title:       str
    description: Optional[str]
    severity:    str
    camera:      str
    lat:         Optional[float]
    lng:         Optional[float]
    time:        str
    active:      bool


class MapZone(BaseModel):
    id:           int
    name:         str
    camera_count: int
