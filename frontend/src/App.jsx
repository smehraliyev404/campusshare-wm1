import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import DiscoveryPage from './pages/DiscoveryPage.jsx'
import ListingDetailsPage from './pages/ListingDetailsPage.jsx'
import RequestPage from './pages/RequestPage.jsx'
import FavouritesPage from './pages/FavouritesPage.jsx'
import MyProfilePage from './pages/MyProfilePage.jsx'
import PublicProfilePage from './pages/PublicProfilePage.jsx'
import MyListingsPage from './pages/MyListingsPage.jsx'
import ListingFormPage from './pages/ListingFormPage.jsx'
import AvailabilityPage from './pages/AvailabilityPage.jsx'
import TransactionsPage from './pages/TransactionsPage.jsx'
import TransactionDetailsPage from './pages/TransactionDetailsPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import BundlePlannerPage from './pages/BundlePlannerPage.jsx'
import MessagesPage from './pages/MessagesPage.jsx'
import ConversationPage from './pages/ConversationPage.jsx'
import WaitlistPage from './pages/WaitlistPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DiscoveryPage />} />
        <Route path="/listings/:id" element={<ListingDetailsPage />} />
        <Route path="/listings/:id/request" element={<RequestPage />} />
        <Route path="/favourites" element={<FavouritesPage />} />
        <Route path="/profile" element={<MyProfilePage />} />
        <Route path="/users/:id" element={<PublicProfilePage />} />
        <Route path="/my-listings" element={<MyListingsPage />} />
        <Route path="/my-listings/new" element={<ListingFormPage />} />
        <Route path="/my-listings/:id/edit" element={<ListingFormPage />} />
        <Route path="/my-listings/:id/availability" element={<AvailabilityPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/transactions/:id" element={<TransactionDetailsPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/bundle" element={<BundlePlannerPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/messages/:id" element={<ConversationPage />} />
        <Route path="/waitlist" element={<WaitlistPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  )
}

export default App
