import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { AlertTriangle, Home, RefreshCw } from 'lucide-react'
import { Button } from '@/shared/ui/primitives'

/** Error boundary per route: retry, a way home, and a reference for support (never patient data). */
export function RouteError({ notFound }: { notFound?: boolean }) {
  const err = useRouteError() as unknown
  const is404 = notFound || (isRouteErrorResponse(err) && err.status === 404)
  const ref = Math.random().toString(36).slice(2, 10)
  if (err && !is404) console.error('[route error]', ref, err)
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-warning-soft text-warning">
          <AlertTriangle />
        </div>
        <h1 className="text-lg font-semibold">{is404 ? 'Page not found' : 'This screen hit a problem'}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {is404
            ? 'The link may be old or mistyped.'
            : `Your data is safe. Try again, and if it keeps happening, share reference ${ref} with support.`}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          {!is404 && (
            <Button variant="outline" onClick={() => location.reload()}>
              <RefreshCw /> Try again
            </Button>
          )}
          <Button asChild>
            <Link to="/">
              <Home /> Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
