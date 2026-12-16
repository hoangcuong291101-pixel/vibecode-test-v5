import { appName } from '../../app-config';

// Empty home screen. Replace it when the first feature is added.
export default function HomeScreen() {
  return (
    <>
      <h1 className="text-3xl font-bold text-foreground">{appName}</h1>
      <p className="mt-2 text-muted-foreground">Dự án trống. Hãy nói với AI bạn muốn làm gì.</p>
    </>
  );
}
