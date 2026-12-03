# Local media management

Uploads remain on the host computer under `STORAGE_PATH/media`. PostgreSQL stores generated file references, original display names, checksums, sizes, categories, tags, volume and clip timestamps. It never stores video/audio binary content.

Accepted source types: MP3/WAV/OGG, MP4/WebM, JPG/JPEG/PNG/WebP. Magic-byte checks reject mismatched files. FFmpeg decodes uploads, strips identifying metadata and normalizes audio to MP3, video to H.264/AAC MP4 and images to PNG. This requires disk space for both the temporary original and processed output. No external media service is used. Large video files are streamed rather than loaded wholesale into Node memory.

The original SHA-256 detects repeated uploads. Generated filenames prevent path traversal or unsafe original filenames from determining disk paths. Preview is explicit on the host. Production serving supports HTTP byte ranges through Express `sendFile`; projection media is limited to the current question and already revealed assets. Projection URLs and Content-Disposition never use original filenames.

Edit a media record to set category/tags, archive it, and adjust start/end seconds or volume. Attach the same asset to several questions. Question mode determines whether an asset is required before session creation. The session snapshots media settings so later edits do not alter past games. Files referenced by questions or any saved session cannot be deleted through the library.

Playback seeks using server command timestamps, bounds the configured clip duration, and sends sound only to projection. Browser autoplay requires a gesture. Invalid recordings or unsupported source encodings produce upload/playback errors. Demo music/voice entries await licensed local files; titles alone do not make them playable.

The generated chime and CSS artwork are original application assets. FFmpeg and other bundled dependencies retain their respective licenses. Do not distribute copyrighted songs, recordings, movie clips or posters without the necessary permission.
