export function resumableUploadEndpoint(supabaseUrl: string) {
  const url = new URL(supabaseUrl);
  const hostedProject = url.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/u);
  if (hostedProject) url.hostname = `${hostedProject[1]}.storage.supabase.co`;
  return new URL("/storage/v1/upload/resumable", url).toString();
}
