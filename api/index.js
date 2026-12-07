import { addonBuilder, getRouter } from 'stremio-addon-sdk';
import fetch from 'node-fetch';

const builder = new addonBuilder({
    id: 'org.stremio.youtube-trailers',
    version: '1.0.0',
    name: 'YouTube Trailers',
    description: 'YouTube Trailers with 4K support',
    resources: ['stream'],
    types: ['movie', 'series'],
    catalogs: [],
    idPrefixes: ['tt', 'tmdb:']
});

const TMDB_TOKEN = process.env.TMDB_READ_ACCESS_TOKEN;
const LANGUAGE_PREF = process.env.LANGUAGE_PREF || 'ar';
const LANGUAGE_STRICT = process.env.LANGUAGE_STRICT || '0';

builder.defineStreamHandler(async ({ type, id }) => {
    try {
        let tmdbId = id;
        if (id.startsWith('tt')) {
             const findRes = await fetch(`https://api.themoviedb.org/3/find/${id}?external_source=imdb_id&language=${LANGUAGE_PREF}`, {
                headers: { Authorization: `Bearer ${TMDB_TOKEN}` }
            });
            const findData = await findRes.json();
            if (findData.movie_results && findData.movie_results.length > 0) {
                tmdbId = findData.movie_results[0].id;
            } else if (findData.tv_results && findData.tv_results.length > 0) {
                tmdbId = findData.tv_results[0].id;
            } else {
                return { streams: [] };
            }
        }

        const mediaType = type === 'movie' ? 'movie' : 'tv';
        const videoRes = await fetch(`https://api.themoviedb.org/3/${mediaType}/${tmdbId}/videos?language=${LANGUAGE_PREF}`, {
            headers: { Authorization: `Bearer ${TMDB_TOKEN}` }
        });
        const videoData = await videoRes.json();

        let videos = videoData.results || [];
        if (videos.length === 0 && LANGUAGE_STRICT === '0') {
            const fallbackRes = await fetch(`https://api.themoviedb.org/3/${mediaType}/${tmdbId}/videos`, {
                headers: { Authorization: `Bearer ${TMDB_TOKEN}` }
            });
            const fallbackData = await fallbackRes.json();
            videos = fallbackData.results || [];
        }

        const trailers = videos.filter(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
        
        const streams = trailers.map(trailer => {
            const videoUrl = `https://www.youtube.com/watch?v=${trailer.key}&vq=hd1080`;
            return {
                title: `${trailer.name} (${trailer.type})`,
                url: videoUrl
            };
        });

        return { streams };
    } catch (error) {
        console.error(error);
        return { streams: [] };
    }
});

export default getRouter(builder.getInterface());
