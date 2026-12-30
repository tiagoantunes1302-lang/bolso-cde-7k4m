declare const __MAPA__: { versao: string; bytes: number }
declare const __LOJAS__: string
interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
interface DeviceOrientationEvent { webkitCompassHeading?: number }
