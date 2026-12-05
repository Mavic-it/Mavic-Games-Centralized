# Local media management

Uploads remain on the host computer under `STORAGE_PATH/media`. PostgreSQL stores generated file references, original display names, checksums, sizes, categories, tags, volume and clip timestamps. It never stores video/audio binary content.

Accepted source types include MP3, WAV, OGG, M4A, MP4, WebM, JPEG, PNG, and WebP. Magic-byte checks reject mismatched files. FFmpeg decodes uploads, strips identifying metadata, and normalizes audio to MP3, video to H.264/AAC MP4, and images to PNG. Allow disk space for both the temporary original and processed output.

The original SHA-256 detects repeated uploads. Generated filenames prevent path traversal or unsafe original filenames from determining disk paths. Preview is explicit on the host. Production serving supports HTTP byte ranges through Express `sendFile`; projection media is limited to the current question and already revealed assets. Projection URLs and Content-Disposition never use original filenames.

Edit a media record to set category/tags, archive it, and adjust start/end seconds or volume. Attach the same asset to several questions. Question mode determines whether an asset is required before session creation. The session snapshots media settings so later edits do not alter past games. Files referenced by questions or any saved session cannot be deleted through the library.

The question editor reuses a shared media picker with local upload, selection, preview and association removal. The lyrics editor captures its audio preview position with Set Stop Time. The API checks configured timestamps against local recording duration. Global sound-effect references are protected from deletion as well as question and session references.

Playback seeks using server command timestamps and honors the configured clip duration or lyrics stop point. The host's shared mixer outputs audio, and the projection displays silent video. Invalid or unsupported recordings produce upload or playback errors. See the [event audio guide](EVENT_AUDIO.md) for library management, upload limits, playlists, and the mixer.

The generated chime and CSS artwork are original application assets. FFmpeg and other bundled dependencies retain their respective licenses. Do not distribute copyrighted songs, recordings, movie clips or posters without the necessary permission.
