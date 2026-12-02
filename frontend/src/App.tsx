import { MotionConfig } from "framer-motion";
import { type ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Toaster } from "@/components/ui/Toaster";
import { AuthProvider } from "@/context/AuthContext";
import { useAuth } from "@/context/auth-context";
import { ResultProvider } from "@/context/ResultContext";
import { useResult } from "@/context/result-context";
import { LoginPage } from "@/features/auth/LoginPage";
import { appConfig } from "@/lib/config";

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
      <Route path="/login" element={<LoginPage useMock={useMock} />} />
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
