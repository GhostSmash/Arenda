param(
    [string]$Dir = 'D:\Ilya\arenda\Lease\screenshots'
)
Add-Type -AssemblyName System.Drawing

function New-ContactSheet {
    param(
        [string[]]$Files,
        [string]$Out,
        [int]$Cols,
        [int]$ThumbW,
        [int]$ThumbH
    )
    $rows = [int][Math]::Ceiling([double]$Files.Count / $Cols)
    $w = [int]($Cols * $ThumbW)
    $h = [int]($rows * $ThumbH)
    $bmp = [System.Drawing.Bitmap]::new($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Black)
    $font = [System.Drawing.Font]::new('Arial', 10, [System.Drawing.FontStyle]::Bold)
    $brush = [System.Drawing.Brushes]::Yellow
    for ($i = 0; $i -lt $Files.Count; $i++) {
        $x = [int](($i % $Cols) * $ThumbW)
        $y = [int]([Math]::Floor($i / $Cols) * $ThumbH)
        $img = [System.Drawing.Bitmap]::FromFile($Files[$i])
        $g.DrawImage($img, $x, $y, $ThumbW, $ThumbH)
        $name = [System.IO.Path]::GetFileNameWithoutExtension($Files[$i])
        $g.DrawString($name, $font, $brush, ($x + 6), ($y + 6))
        $img.Dispose()
    }
    $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

$d = $Dir
New-ContactSheet -Files @(
    "$d\04-corridor-start.png", "$d\05-corridor-door.png", "$d\06-corridor-door-lit.png",
    "$d\07-room-overview.png", "$d\08-room-bed.png", "$d\09-room-wardrobe.png"
) -Out "$d\sheet1.png" -Cols 3 -ThumbW 480 -ThumbH 270

New-ContactSheet -Files @(
    "$d\10-room-tv.png", "$d\11-room-window.png", "$d\12-room-fusebox.png",
    "$d\13-door-room-closed.png", "$d\14-door-room-open.png", "$d\15-monster-doorway.png"
) -Out "$d\sheet2.png" -Cols 3 -ThumbW 480 -ThumbH 270

New-ContactSheet -Files @(
    "$d\16-door-corridor-open.png", "$d\17-monster-close.png", "$d\18-hide-bed.png",
    "$d\19-hide-wardrobe.png", "$d\20-hide-wardrobe-shift.png", "$d\21-event-tv.png",
    "$d\22-event-window.png", "$d\23-event-fuse-dark.png"
) -Out "$d\sheet3.png" -Cols 4 -ThumbW 400 -ThumbH 225

Write-Output 'sheets done'
