import homeImage from '../assets/home-lab.jpg';
import { useEffect, useState } from 'react';
import { getOrders } from '../services/orderService';
import type { Order } from '../types/Order';
import './HomePage.css';

export default function HomePage() {
  const [isAuthenticated] = useState(() => Boolean(localStorage.getItem('token')));
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(isAuthenticated);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let isActive = true;
    void getOrders()
      .then((orders) => {
        if (isActive) {
          setPendingOrders(orders.filter((order) => order.status === 'pending'));
        }
      })
      .catch((loadError: unknown) => {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load orders.');
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [isAuthenticated]);

  return (
    <div className="home-page">
      <div className="home-intro">
        <h1>Welcome to the Lab Orders Management System</h1>
        <p>Use the navigation bar to manage orders, suppliers, and products.</p>
      </div>
      <img src={homeImage} alt="Laboratory equipment" className="home-image" />
      <section className="pending-orders" aria-labelledby="pending-orders-title" dir="ltr">
        <h2 id="pending-orders-title">Pending Orders</h2>
        {!isAuthenticated ? (
          <p>Sign in to view orders that have not arrived yet.</p>
        ) : isLoading ? (
          <p role="status">Loading orders...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : pendingOrders.length > 0 ? (
          <ul>
            {pendingOrders.map((order) => (
              <li key={order.order_id ?? `${order.description}-${order.order_date}`}>
                Product {order.description} was ordered on {new Date(order.order_date).toLocaleDateString('en-GB')} and has not arrived yet.
              </li>
            ))}
          </ul>
        ) : (
          <p>No orders are pending delivery.</p>
        )}
      </section>
    </div>
  );
}
