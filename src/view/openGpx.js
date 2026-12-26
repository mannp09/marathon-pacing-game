// Reads a GPX file the visitor picked. The file is parsed here, in the page,
// and is never sent anywhere or stored.

import { checkText, courseFromTrack, MAX_BYTES, readTrack, TrackError } from '../core/gpx.js';

/** @returns {Promise<object>} a course, or throws a TrackError with a plain message */
export async function openGpx(file) {
  if (file.size > MAX_BYTES) throw new TrackError('That file is over 10 MB.');
  const text = await file.text();
  checkText(text);
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new TrackError('That file is not readable as GPX.');
  return courseFromTrack(readTrack(doc));
}
