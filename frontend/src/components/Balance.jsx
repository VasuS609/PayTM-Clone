
export const Balance = ({ value }) => {
    return <div className="flex">
        <div className="font-semibold text-lg ">
            Your balance :
        </div>
        <div className="font-semibold ml-4 text-lg text-blue-900">
            Rs {value}
        </div>
    </div>
}