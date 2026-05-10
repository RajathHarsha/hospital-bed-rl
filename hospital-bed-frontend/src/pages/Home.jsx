import Header from "../components/Header";
import DashboardCards from "../components/DashboardCards";
import PredictionForm from "../components/PredictionForm";
import MetricsCharts from "../components/MetricsCharts";
import MlopsStatus from "../components/MlopsStatus";
import ArchitectureFlow from "../components/ArchitectureFlow";
import Footer from "../components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans">
      <Header />
      <main className="max-w-7xl mx-auto px-4 py-8 space-y-12">
        <DashboardCards />
        <PredictionForm />
        <MetricsCharts />
        <MlopsStatus />
        <ArchitectureFlow />
      </main>
      <Footer />
    </div>
  );
}