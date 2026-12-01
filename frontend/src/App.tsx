import { MotionConfig } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Toaster } from "@/components/ui/Toaster";
import { AuthProvider } from "@/context/AuthContext";
import { useAuth } from "@/context/auth-context";
import { ResultProvider } from "@/context/ResultContext";
import { useResult } from "@/context/result-context";
import { appConfig } from "@/lib/config";
import { MOCK_DEMO_CREDENTIALS } from "@/services/mocks";
import type { NormalizedApiError } from "@/types/contracts";

function RequireAuth({ children }: { readonly children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <>{children}</>;
}

interface PlaceholderRouteProps {
  readonly useMock: boolean;
}

function LoginPlaceholderView({ useMock }: PlaceholderRouteProps) {
  const { isAuthenticated, isSubmitting, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [authError, setAuthError] = useState<string | null>(null);

  const stateRecord =
    typeof location.state === "object" && location.state !== null
      ? (location.state as { from?: string })
      : {};
  const redirectTarget =
    typeof stateRecord.from === "string" &&
    stateRecord.from.startsWith("/") &&
    stateRecord.from !== "/login"
      ? stateRecord.from
      : "/dashboard";

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  async function handleDevMockSignIn() {
    setAuthError(null);
    try {
      await login(MOCK_DEMO_CREDENTIALS);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const normalized = err as NormalizedApiError;
      setAuthError(normalized.message ?? "Unable to sign in.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-app font-sans text-fg-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-70 focus:rounded-md focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-fg-inverse focus:ring-2 focus:ring-border-token-focus-dark"
      >
        Skip to main content
      </a>

      <header className="flex h-16 items-center justify-between border-b border-border-token-dark bg-surface-sidebar px-6">
        <span className="font-display text-lg font-semibold text-fg-inverse">
          Agentica
        </span>
        {useMock ? (
          <Badge variant="warning" role="status" dot>
            Mock data
          </Badge>
        ) : null}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-10 focus:outline-none"
      >
        <Card className="w-full">
          <CardHeader>
            <CardTitle as="h1" className="text-2xl">
              Sign In
            </CardTitle>
            <CardDescription>
              Authenticate to access the Agentica Multi-Agent AI Enterprise
              Platform.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            {authError ? (
              <Alert
                variant="error"
                title="Authentication failed"
                description={authError}
              />
            ) : null}

            {useMock ? (
              <Alert
                variant="info"
                role="note"
                title="Development Mock Mode Active"
                description="Sign in uses the standard AuthContext login and sessionStorage flow with simulated credentials."
              />
            ) : (
              <Alert
                variant="info"
                role="note"
                title="Phase B Shell Ready"
                description="Full credential form UI is scheduled for Phase C."
              />
            )}
          </CardContent>

          {useMock ? (
            <CardFooter className="justify-end">
              <Button
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                onClick={() => void handleDevMockSignIn()}
                rightIcon={<ArrowRight strokeWidth={1.75} className="h-4 w-4 rtl:rotate-180" />}
                className="w-full"
              >
                Continue with Demo Account
              </Button>
            </CardFooter>
          ) : null}
        </Card>
      </main>
    </div>
  );
}

function DashboardPlaceholderView() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-fg-primary">
          Dashboard
        </h1>
        <p className="mt-1 font-sans text-[13px] text-fg-secondary">
          Your AI workspace at a glance{user ? ` — ${user.name}` : ""}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Workspace Navigation Hub</CardTitle>
          <CardDescription>
            Phase B shell and route guards are active. Select a Phase 1 module
            to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {/* Buttons (not <Link><Button/></Link>): nested interactive content is
              invalid HTML and creates two tab stops per action. Phase C replaces
              these placeholders. */}
          <Button variant="primary" onClick={() => navigate("/upload")}>
            Upload Document
          </Button>
          <Button variant="outline" onClick={() => navigate("/results")}>
            View Latest Results
          </Button>
          <Button variant="secondary" onClick={() => navigate("/chat")}>
            Open AI Chat
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}

function UploadPlaceholderView() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-fg-primary">
          Upload Document
        </h1>
        <p className="mt-1 font-sans text-[13px] text-fg-secondary">
          Supports PDF, DOCX, PNG, and JPG documents for multi-agent processing.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ingestion Workspace Placeholder</CardTitle>
          <CardDescription>
            Drag-and-drop uploader and client validation controls will mount
            here in Phase C.
          </CardDescription>
        </CardHeader>
      </Card>
    </section>
  );
}

function ResultsPlaceholderView() {
  const { latestResult } = useResult();

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-fg-primary">
          Processing Results
        </h1>
        <p className="mt-1 font-sans text-[13px] text-fg-secondary">
          Structured extraction, confidence scoring, and validation status.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {latestResult
              ? `Document ${latestResult.document_id}`
              : "No Document Processed Yet"}
          </CardTitle>
          <CardDescription>
            {latestResult
              ? `Routed to ${latestResult.agent} agent (${Math.round(latestResult.confidence * 100)}% confidence).`
              : "Upload a document to inspect extracted fields and validation rules."}
          </CardDescription>
        </CardHeader>
      </Card>
    </section>
  );
}

function ChatPlaceholderView() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-fg-primary">
          AI Chat Assistant
        </h1>
        <p className="mt-1 font-sans text-[13px] text-fg-secondary">
          Grounded enterprise Knowledge Base Q&amp;A with source citations.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Conversation Thread Placeholder</CardTitle>
          <CardDescription>
            Query composer and SourceList citations will mount here in Phase C.
          </CardDescription>
        </CardHeader>
      </Card>
    </section>
  );
}

export function AppRoutes({
  useMock = appConfig.useMock,
}: {
  readonly useMock?: boolean;
}) {
  return (
    <Routes>
      <Route path="/login" element={<LoginPlaceholderView useMock={useMock} />} />
      <Route
        element={
          <RequireAuth>
            <AppShell useMock={useMock} />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPlaceholderView />} />
        <Route path="/upload" element={<UploadPlaceholderView />} />
        <Route path="/results" element={<ResultsPlaceholderView />} />
        <Route path="/chat" element={<ChatPlaceholderView />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export interface AppProps {
  readonly useMock?: boolean;
}

export function App({ useMock = appConfig.useMock }: AppProps = {}) {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider useMock={useMock}>
          <ResultProvider>
            <Toaster />
            <AppRoutes useMock={useMock} />
          </ResultProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
